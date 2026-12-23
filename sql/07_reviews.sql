-- Этап 9. Раздел «Отзывы». Существующий контент не перезаписывается.
INSERT INTO public.site_sections(section_key,draft_content,published_content)
VALUES ('psycoach_reviews', $reviews${"items":[{"id":"review-1","text":"«Пришла с постоянной тревогой и бессонницей. За 8 сессий научилась распознавать триггеры и возвращать себя в спокойствие. Алексей — бережный и структурный специалист».","topic":"Тревога · 8 сессий","author":"Елена, 34 года","visible":true},{"id":"review-2","text":"«Выгорел на работе до полного безразличия. С Алексеем разобрали, куда уходит энергия, и построили новый график. Через 2 месяца снова чувствую вкус к жизни».","topic":"Выгорание · 6 сессий","author":"Дмитрий, 41 год","visible":true},{"id":"review-3","text":"«Были на грани развода. Парные сессии помогли услышать друг друга без обвинений. Мы снова вместе — и это не „терпение“, а настоящее желание быть рядом».","topic":"Парная терапия · 10 сессий","author":"Анна и Сергей, 38 и 42","visible":true}]}$reviews$::jsonb, $reviews${"items":[{"id":"review-1","text":"«Пришла с постоянной тревогой и бессонницей. За 8 сессий научилась распознавать триггеры и возвращать себя в спокойствие. Алексей — бережный и структурный специалист».","topic":"Тревога · 8 сессий","author":"Елена, 34 года","visible":true},{"id":"review-2","text":"«Выгорел на работе до полного безразличия. С Алексеем разобрали, куда уходит энергия, и построили новый график. Через 2 месяца снова чувствую вкус к жизни».","topic":"Выгорание · 6 сессий","author":"Дмитрий, 41 год","visible":true},{"id":"review-3","text":"«Были на грани развода. Парные сессии помогли услышать друг друга без обвинений. Мы снова вместе — и это не „терпение“, а настоящее желание быть рядом».","topic":"Парная терапия · 10 сессий","author":"Анна и Сергей, 38 и 42","visible":true}]}$reviews$::jsonb)
ON CONFLICT(section_key) DO NOTHING;

-- Публичное чтение только опубликованных видимых карточек.
CREATE OR REPLACE FUNCTION public.get_published_psycoach_reviews()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $$
 SELECT jsonb_build_object(
   'items',
   COALESCE(
     (
       SELECT jsonb_agg(item.value ORDER BY item.ordinality)
       FROM jsonb_array_elements(s.published_content->'items')
         WITH ORDINALITY AS item(value, ordinality)
       WHERE item.value->>'visible' IS DISTINCT FROM 'false'
     ),
     '[]'::jsonb
   )
 )
 FROM public.site_sections AS s WHERE s.section_key='psycoach_reviews';
$$;
REVOKE ALL ON FUNCTION public.get_published_psycoach_reviews() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_published_psycoach_reviews() TO anon, authenticated;

-- Публикация с проверкой владельца и обязательных полей видимых отзывов.
CREATE OR REPLACE FUNCTION public.publish_psycoach_reviews()
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=''
AS $$
DECLARE v_draft jsonb;
DECLARE v_result jsonb;
BEGIN
 IF auth.uid() IS DISTINCT FROM '57af32fb-ea64-43e9-9744-089aea318ebb'::uuid THEN
   RAISE EXCEPTION 'Нет прав на публикацию' USING ERRCODE='42501';
 END IF;
 SELECT draft_content INTO v_draft FROM public.site_sections
 WHERE section_key='psycoach_reviews' FOR UPDATE;
 IF v_draft IS NULL OR jsonb_typeof(v_draft->'items') IS DISTINCT FROM 'array' OR jsonb_array_length(v_draft->'items')>100 THEN
   RAISE EXCEPTION 'Некорректный список отзывов' USING ERRCODE='22023';
 END IF;
 IF EXISTS (
   SELECT 1 FROM jsonb_array_elements(v_draft->'items') item
   WHERE item->>'visible' IS DISTINCT FROM 'false'
   AND (nullif(btrim(item->>'text'),'') IS NULL OR nullif(btrim(item->>'topic'),'') IS NULL OR nullif(btrim(item->>'author'),'') IS NULL)
 ) THEN RAISE EXCEPTION 'Заполните текст, тему и автора видимых отзывов' USING ERRCODE='22023';
 END IF;
 UPDATE public.site_sections SET published_content=v_draft,updated_at=now()
 WHERE section_key='psycoach_reviews' RETURNING published_content INTO v_result;
 IF v_result IS NULL THEN RAISE EXCEPTION 'Раздел отзывов не найден' USING ERRCODE='42501'; END IF;
 RETURN v_result;
END;
$$;
REVOKE ALL ON FUNCTION public.publish_psycoach_reviews() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.publish_psycoach_reviews() FROM anon;
GRANT EXECUTE ON FUNCTION public.publish_psycoach_reviews() TO authenticated;

-- Контрольный запрос: одна запись, три исходных отзыва и две функции.
SELECT section_key, jsonb_array_length(draft_content->'items') AS cards,
 to_regprocedure('public.get_published_psycoach_reviews()') IS NOT NULL AS public_read_ready,
 to_regprocedure('public.publish_psycoach_reviews()') IS NOT NULL AS publish_ready
FROM public.site_sections WHERE section_key='psycoach_reviews';
