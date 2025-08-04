-- Create service_entries table
CREATE TABLE public.service_entries (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  vehicle_id UUID NOT NULL REFERENCES public.vehicles(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('service', 'repair')),
  date DATE NOT NULL,
  mileage INTEGER NOT NULL,
  workshop TEXT NOT NULL,
  comments TEXT,
  receipt_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.service_entries ENABLE ROW LEVEL SECURITY;

-- Create policies for service_entries
CREATE POLICY "Users can view their own service entries" 
ON public.service_entries 
FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own service entries" 
ON public.service_entries 
FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own service entries" 
ON public.service_entries 
FOR UPDATE 
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own service entries" 
ON public.service_entries 
FOR DELETE 
USING (auth.uid() = user_id);

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_service_entries_updated_at
BEFORE UPDATE ON public.service_entries
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();