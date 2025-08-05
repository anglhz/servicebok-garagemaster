-- Create table for engine oils
CREATE TABLE public.engine_oils (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  vehicle_id UUID NOT NULL,
  user_id UUID NOT NULL,
  oil_type TEXT NOT NULL,
  volume DECIMAL(4,1) NOT NULL,
  brand TEXT,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.engine_oils ENABLE ROW LEVEL SECURITY;

-- Create policies for user access
CREATE POLICY "Users can view their own engine oils" 
ON public.engine_oils 
FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own engine oils" 
ON public.engine_oils 
FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own engine oils" 
ON public.engine_oils 
FOR UPDATE 
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own engine oils" 
ON public.engine_oils 
FOR DELETE 
USING (auth.uid() = user_id);

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_engine_oils_updated_at
BEFORE UPDATE ON public.engine_oils
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();