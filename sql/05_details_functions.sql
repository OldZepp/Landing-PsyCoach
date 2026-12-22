-- FGd11: RPC для оставшихся текстовых разделов.
-- Публичная функция выдает исключительно published_content.
CREATE OR REPLACE FUNCTION public.get_published_psycoach_details()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $$
 SELECT jsonb_build_object(
   'method',(SELECT published_content FROM public.site_sections WHERE section_key='psycoach_method'),
   'faq',(SELECT published_content FROM public.site_sections WHERE section_key='psycoach_faq'),
   'about',(SELECT published_content FROM public.site_sections WHERE section_key='psycoach_about'),
   'contact',(SELECT published_content FROM public.site_sections WHERE section_key='psycoach_contact')
 );
$$;
REVOKE ALL ON FUNCTION public.get_published_psycoach_details() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_published_psycoach_details() TO anon,authenticated;

-- Публикация только владельцем; RLS выполняется как вызывающий пользователь.
CREATE OR REPLACE FUNCTION public.publish_psycoach_detail_section(p_section_key text)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=''
AS $$
DECLARE result jsonb;
BEGIN
 IF auth.uid() IS DISTINCT FROM '57af32fb-ea64-43e9-9744-089aea318ebb'::uuid
 OR p_section_key NOT IN ('psycoach_method','psycoach_faq','psycoach_about','psycoach_contact') THEN
   RAISE EXCEPTION 'Not authorized or invalid section' USING ERRCODE='42501';
 END IF;
 UPDATE public.site_sections
 SET published_content=draft_content,updated_at=now()
 WHERE section_key=p_section_key
 RETURNING published_content INTO result;
 IF NOT FOUND THEN RAISE EXCEPTION 'Section not accessible' USING ERRCODE='42501'; END IF;
 RETURN result;
END;
$$;
REVOKE ALL ON FUNCTION public.publish_psycoach_detail_section(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.publish_psycoach_detail_section(text) FROM anon;
GRANT EXECUTE ON FUNCTION public.publish_psycoach_detail_section(text) TO authenticated;
