CREATE POLICY ad_insert_sd_admin ON public.app_defaults FOR INSERT TO authenticated
  WITH CHECK (key = 'ito.smart-service-desk.financeiro' AND public.has_permission(auth.uid(), 'page.sd.admin'));
CREATE POLICY ad_update_sd_admin ON public.app_defaults FOR UPDATE TO authenticated
  USING (key = 'ito.smart-service-desk.financeiro' AND public.has_permission(auth.uid(), 'page.sd.admin'))
  WITH CHECK (key = 'ito.smart-service-desk.financeiro' AND public.has_permission(auth.uid(), 'page.sd.admin'));