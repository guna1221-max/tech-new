-- Add status field to profiles table for alumni approval workflow
ALTER TABLE profiles ADD COLUMN status text DEFAULT 'active' CHECK (status IN ('active', 'pending', 'rejected'));

-- Update existing alumni profiles to pending status
UPDATE profiles SET status = 'pending' WHERE role = 'alumni';

-- Update RLS policies to handle status
DROP POLICY IF EXISTS "Users can view all profiles" ON profiles;
CREATE POLICY "Users can view active profiles" ON profiles FOR SELECT TO authenticated USING (status = 'active' OR auth.uid() = id);
CREATE POLICY "Admins can view all profiles" ON profiles FOR SELECT TO authenticated USING (
  EXISTS (
    SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin'
  )
);

-- Allow admins to update profile status
CREATE POLICY "Admins can update profile status" ON profiles FOR UPDATE TO authenticated USING (
  EXISTS (
    SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin'
  )
) WITH CHECK (
  EXISTS (
    SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin'
  )
);