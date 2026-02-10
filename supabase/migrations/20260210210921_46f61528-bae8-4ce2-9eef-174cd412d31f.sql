
CREATE TABLE public.vehicle_documents (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  vehicle_id UUID NOT NULL REFERENCES public.vehicles(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  category TEXT NOT NULL,
  file_url TEXT NOT NULL,
  file_name TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.vehicle_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own vehicle documents"
ON public.vehicle_documents FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own vehicle documents"
ON public.vehicle_documents FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own vehicle documents"
ON public.vehicle_documents FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own vehicle documents"
ON public.vehicle_documents FOR DELETE
USING (auth.uid() = user_id);
