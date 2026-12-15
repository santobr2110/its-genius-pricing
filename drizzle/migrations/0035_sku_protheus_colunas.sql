ALTER TABLE public.tax_product_codes
  ADD COLUMN descritivo_sku text,
  ADD COLUMN familia text,
  ADD COLUMN tipo text,
  ADD COLUMN tipo_oferta text,
  ADD COLUMN conta_receita text,
  ADD COLUMN substituido_por text;

ALTER TABLE public.tax_product_codes
  ADD CONSTRAINT tax_product_codes_sku_formato CHECK (descritivo_sku IS NULL OR (
    codigo ~ '^ITS-[A-Z]{3}-[A-Z0-9]{3}(-[A-Z0-9]{2,3})?$'
    AND length(codigo) <= 15
    AND length(descritivo_sku) <= 100
    AND descritivo_sku = upper(descritivo_sku)
  ));