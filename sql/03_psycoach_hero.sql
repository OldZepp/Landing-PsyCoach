-- Этап FGd11: отделяем реальные данные лендинга от ранее созданного deploy_test.
-- Выполняется от владельца базы в TatNet Supabase SQL Editor.
-- Таблица public.site_sections и политики владельца уже созданы в предыдущем этапе.
-- Безопасно повторять: начальные данные не затирают пользовательские изменения.

INSERT INTO public.site_sections (section_key, draft_content, published_content)
VALUES (
  'psycoach_hero',
  "{\"title\":\"Помогаю справиться с тревогой, выгоранием и кризисом в отношениях\",\"subtitle\":\"Психолог и коуч с опытом 12 лет. Работаю бережно, без осуждения и «воды». Разберём запрос → составим план → вместе дойдём до результата.\"}"::jsonb,
  "{\"title\":\"Помогаю справиться с тревогой, выгоранием и кризисом в отношениях\",\"subtitle\":\"Психолог и коуч с опытом 12 лет. Работаю бережно, без осуждения и «воды». Разберём запрос → составим план → вместе дойдём до результата.\"}"::jsonb
)
ON CONFLICT (section_key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.get_published_psycoach_hero()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT published_content FROM public.site_sections
  WHERE section_key = 'psycoach_hero' LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.get_published_psycoach_hero() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_published_psycoach_hero() TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.publish_psycoach_hero_draft()
RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE published jsonb;
BEGIN
  IF auth.uid() IS DISTINCT FROM '57af32fb-ea64-43e9-9744-089aea318ebb'::uuid THEN
    RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501';
  END IF;
  UPDATE public.site_sections
  SET published_content = draft_content, updated_at = now()
  WHERE section_key = 'psycoach_hero'
  RETURNING published_content INTO published;
  IF NOT FOUND THEN RAISE EXCEPTION 'Section not accessible' USING ERRCODE = '42501'; END IF;
  RETURN published;
END;
$$;
REVOKE ALL ON FUNCTION public.publish_psycoach_hero_draft() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.publish_psycoach_hero_draft() FROM anon;
GRANT EXECUTE ON FUNCTION public.publish_psycoach_hero_draft() TO authenticated;

-- Контроль:
SELECT section_key, draft_content, published_content
FROM public.site_sections WHERE section_key = 'psycoach_hero';
