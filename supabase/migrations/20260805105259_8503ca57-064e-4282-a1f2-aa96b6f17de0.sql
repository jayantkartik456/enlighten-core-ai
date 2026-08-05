
CREATE POLICY "school files read own" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'school' AND owner = auth.uid());
CREATE POLICY "school files upload own" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'school' AND owner = auth.uid() AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "school files update own" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'school' AND owner = auth.uid());
CREATE POLICY "school files delete own" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'school' AND owner = auth.uid());
