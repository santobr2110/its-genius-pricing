CREATE POLICY "PH planilhas: quem cota envia na própria pasta" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'ph-planilhas' AND (storage.foldername(name))[1] = auth.uid()::text AND public.has_permission(auth.uid(), 'page.ph.quote'));
CREATE POLICY "PH planilhas: quem acessa o Pacote de Horas lê" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'ph-planilhas' AND public.has_permission(auth.uid(), 'page.ph.view'));