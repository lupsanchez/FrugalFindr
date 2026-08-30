import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AddressInput } from '@/components/AddressInput';
import { ImagePickerGrid } from '@/components/ImagePickerGrid';
import { TagSelector } from '@/components/TagSelector';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { COLORS } from '@/constants/AppConstants';
import { uploadImages } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { supabase } from '@/lib/supabase';
import type { GeocodeResult, ThriftListingType } from '@/lib/types/database';
import { getLimitsForTier } from '@/lib/subscription';

export default function NewThriftScreen() {
  const router = useRouter();
  const { user, profile } = useAuth();
  const [listingType, setListingType] = useState<ThriftListingType>('shop');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [images, setImages] = useState<string[]>([]);
  const [website, setWebsite] = useState('');
  const [phone, setPhone] = useState('');
  const [hours, setHours] = useState('Mon-Sat 10am-6pm');
  const [geocoded, setGeocoded] = useState<GeocodeResult | null>(null);
  const [loading, setLoading] = useState(false);

  const tier = profile?.subscription_tier ?? 'free';

  const publish = async () => {
    if (!user || !name.trim() || !geocoded) {
      Alert.alert('Missing info', 'Please fill in name and address.');
      return;
    }

    setLoading(true);

    const imagePaths = images.length > 0
      ? await uploadImages('thrift-images', user.id, images)
      : [];

    const { error } = await supabase.rpc('create_thrift_listing', {
      p_listing_type: listingType,
      p_name: name.trim(),
      p_description: description.trim() || null,
      p_lat: geocoded.lat,
      p_lng: geocoded.lng,
      p_address_line: geocoded.address_line,
      p_city: geocoded.city,
      p_state: geocoded.state,
      p_postal_code: geocoded.postal_code,
      p_tags: tags,
      p_image_paths: imagePaths,
      p_hours_json: { general: hours },
      p_website: website.trim() || null,
      p_phone: phone.trim() || null,
    });

    setLoading(false);

    if (error) Alert.alert('Error', error.message);
    else router.back();
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.label}>Listing Type</Text>
      <View style={styles.typeRow}>
        {(['shop', 'booth'] as ThriftListingType[]).map((type) => (
          <Pressable
            key={type}
            style={[styles.typeBtn, listingType === type && styles.typeBtnActive]}
            onPress={() => setListingType(type)}
          >
            <Text style={[styles.typeText, listingType === type && styles.typeTextActive]}>
              {type === 'shop' ? 'Thrift Shop' : 'Thrift Booth'}
            </Text>
          </Pressable>
        ))}
      </View>

      <Input value={name} onChangeText={setName} placeholder="Business name *" />
      <Input value={description} onChangeText={setDescription} placeholder="Description" multiline />
      <Input value={hours} onChangeText={setHours} placeholder="Hours (e.g. Mon-Sat 10am-6pm)" />
      <Input value={website} onChangeText={setWebsite} placeholder="Website (optional)" autoCapitalize="none" />
      <Input value={phone} onChangeText={setPhone} placeholder="Phone (optional)" keyboardType="phone-pad" />

      <TagSelector selected={tags} onChange={setTags} />
      <ImagePickerGrid images={images} onChange={setImages} />
      <AddressInput onGeocoded={setGeocoded} />

      <Text style={styles.limit}>
        Plan limit: {getLimitsForTier(tier).max_thrift_listings === -1
          ? 'Unlimited'
          : getLimitsForTier(tier).max_thrift_listings} thrift listing(s)
      </Text>

      <Button title="Publish Listing" onPress={publish} loading={loading} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16 },
  label: { fontWeight: '600', color: COLORS.text, marginBottom: 8 },
  typeRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  typeBtn: {
    flex: 1,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    backgroundColor: COLORS.surface,
  },
  typeBtnActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  typeText: { fontWeight: '600', color: COLORS.text },
  typeTextActive: { color: '#fff' },
  limit: { fontSize: 12, color: COLORS.textSecondary, marginBottom: 12, textAlign: 'center' },
});
