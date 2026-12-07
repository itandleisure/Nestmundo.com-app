-- Uitjes: eigen website van startplekken die nog geen (of een andere) link hadden.
update public.plekken set info_link = 'https://www.cocodrilospark.com/' where id = '6e570002-0000-4000-8000-000000000005' and info_link = '';
update public.plekken set info_link = 'https://www.lobopark.com/' where id = '6e570002-0000-4000-8000-000000000008' and info_link = '';
update public.plekken set info_link = 'https://www.mariposariodebenalmadena.com/' where id = '6e570002-0000-4000-8000-000000000007' and info_link = '';
