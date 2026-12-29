import { supabase } from './supabase';

export async function testSupabaseConnection() {
  try {
    const { error } = await supabase
      .from('maintenance_schedules')
      .select('id')
      .limit(1);

    if (error) {
      throw error;
    }

    console.log('SolarCare Supabase connection successful!');
    return true;
  } catch (error) {
    console.error('Supabase connection failed:', error);
    return false;
  }
}
