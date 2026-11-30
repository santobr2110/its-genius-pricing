DROP POLICY "sd params read" ON public.sd_params;
CREATE POLICY "sd params read" ON public.sd_params FOR SELECT TO authenticated USING ((select public.has_permission((select auth.uid()),'page.sd.view')) OR (select public.has_permission((select auth.uid()),'page.sd.admin')));
DROP POLICY "sd perfis read" ON public.sd_perfis;
CREATE POLICY "sd perfis read" ON public.sd_perfis FOR SELECT TO authenticated USING ((select public.has_permission((select auth.uid()),'page.sd.view')) OR (select public.has_permission((select auth.uid()),'page.sd.admin')));
DROP POLICY "sd rotinas read" ON public.sd_rotinas;
CREATE POLICY "sd rotinas read" ON public.sd_rotinas FOR SELECT TO authenticated USING ((select public.has_permission((select auth.uid()),'page.sd.view')) OR (select public.has_permission((select auth.uid()),'page.sd.admin')));