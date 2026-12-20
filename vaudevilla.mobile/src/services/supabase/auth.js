import { supabase } from '../../lib/supabase';

export const signUp = (email, password, username) =>
  supabase.auth.signUp({
    email: email.trim().toLowerCase(),
    password,
    options: {
      data: { username: username.trim() },
    },
  });

export const signIn = (email, password) =>
  supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });

export const signOut = () => supabase.auth.signOut();

export const getSession = () => supabase.auth.getSession();

export const onAuthChange = (callback) =>
  supabase.auth.onAuthStateChange(callback);

export const getCurrentUser = async () => {
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  return data.user ?? null;
};

export const getMyProfile = async () => {
  const user = await getCurrentUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();

  if (error) throw error;
  return data;
};

export const updateMyProfile = async (patch) => {
  const user = await getCurrentUser();
  if (!user) throw new Error('Faça login primeiro');

  const { data, error } = await supabase
    .from('profiles')
    .update(patch)
    .eq('id', user.id)
    .select()
    .single();

  if (error) throw error;
  return data;
};
export const signInAsGuest = async (username) => {
  const { data, error } = await supabase.auth.signInAnonymously();

  if (error) throw error;

  // O apelido será guardado nos metadados da sessão.
  if (username?.trim()) {
    const { error: updateError } = await supabase.auth.updateUser({
      data: { username: username.trim() },
    });

    if (updateError) throw updateError;
  }

  return data;
};
