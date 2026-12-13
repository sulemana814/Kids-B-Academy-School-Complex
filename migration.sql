BEGIN;
CREATE TABLE IF NOT EXISTS public.kidsb_learning_entries (
 id uuid PRIMARY KEY, pupil_id text NOT NULL, kind text NOT NULL CHECK(kind IN ('attendance','grade','remark')), period text NOT NULL, subject text NOT NULL DEFAULT '', value jsonb NOT NULL, author uuid NOT NULL DEFAULT auth.uid(), created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.kidsb_learning_entries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.kidsb_learning_entries FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.kidsb_learning_entries TO authenticated;
CREATE TABLE IF NOT EXISTS public.kidsb_parent_links (user_id uuid REFERENCES auth.users(id), pupil_id text NOT NULL, PRIMARY KEY(user_id,pupil_id));
ALTER TABLE public.kidsb_parent_links ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.kidsb_parent_links FROM PUBLIC, anon, authenticated;
CREATE OR REPLACE FUNCTION public.kidsb_can_read_pupil(pid text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$ SELECT EXISTS(SELECT 1 FROM public.kidsb_admins WHERE user_id=auth.uid()) OR EXISTS(SELECT 1 FROM public.kidsb_my_pupils() p WHERE p->>'id'=pid) OR EXISTS(SELECT 1 FROM public.kidsb_parent_links WHERE user_id=auth.uid() AND pupil_id=pid) $$;
REVOKE ALL ON FUNCTION public.kidsb_can_read_pupil(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.kidsb_can_read_pupil(text) TO authenticated;
DROP POLICY IF EXISTS learning_read ON public.kidsb_learning_entries;
CREATE POLICY learning_read ON public.kidsb_learning_entries FOR SELECT TO authenticated USING(public.kidsb_can_read_pupil(pupil_id));
DROP POLICY IF EXISTS learning_write ON public.kidsb_learning_entries;
CREATE POLICY learning_write ON public.kidsb_learning_entries FOR INSERT TO authenticated WITH CHECK(author=auth.uid() AND EXISTS(SELECT 1 FROM public.kidsb_my_pupils() p WHERE p->>'id'=pupil_id));
CREATE OR REPLACE FUNCTION public.kidsb_parent_pupils() RETURNS SETOF jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$ SELECT jsonb_build_object('id',p->>'id','name',p->>'name','class',p->>'class','admission',p->>'admission') FROM public.kidsb_state s CROSS JOIN LATERAL jsonb_array_elements(s.payload->'pupils') p JOIN public.kidsb_parent_links l ON l.pupil_id=p->>'id' WHERE l.user_id=auth.uid() $$;
REVOKE ALL ON FUNCTION public.kidsb_parent_pupils() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.kidsb_parent_pupils() TO authenticated;
COMMIT;
