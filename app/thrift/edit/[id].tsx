import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AddressInput } from '@/components/AddressInput';
import { ImagePickerGrid } from '@/components/ImagePickerGrid';
import { LoadingScreen } from '@/components/LoadingScreen';
import { TagSelector } from '@/components/TagSelector';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { COLORS } from '@/constants/AppConstants';
import { uploadImages } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { supabase, getStoragePublicUrl } from '@/lib/supabase';
import type { GeocodeResult, ThriftListing, ThriftListingType } from '@/lib/types/database';

export default function EditThriftScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [listing, setListing] = useState<ThriftListing | null>(null);
  const [listingType, setListingType] = useState<ThriftListingType>('shop');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [images, setImages] = useState<string[]>([]);
  const [website, setWebsite] = useState('');
  const [phone, setPhone] = useState('');
  const [hours, setHours] = useState('');
  const [geocoded, setGeocoded] = useState<GeocodeResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function load() {
      const { data } = await supabase.from('thrift_listings').select('*').eq('id', id).single();
      if (data) {
        const l = data as ThriftListing;
        setListing(l);
        setListingType(l.listing_type);
        setName(l.name);
        setDescription(l.description ?? '');
        setTags(l.tags);
        setWebsite(l.website ?? '');
        setPhone(l.phone ?? '');
        setHours((l.hours_json as Record<string, string>)?.general ?? '');
        setImages(l.image_paths.map((p) => getStoragePublicUrl('thrift-images', p)));
      }
      setLoading(false);
    }
    load();
  }, [id]);

  const save = async () => {
    if (!user || !listing) return;
    setSaving(true);

    const newLocalImages = images.filter(
      (uri) => uri.startsWith('file://') || uri.startsWith('content://') || uri.startsWith('ph://')
    );
    const uploadedPaths = newLocalImages.length > 0
      ? await uploadImages('thrift-images', user.id, newLocalImages)
      : [];

    const update: Record<string, unknown> = {
      listing_type: listingType,
      name: name.trim(),
      description: description.trim() || null,
      tags,
      hours_json: { general: hours },
      website: website.trim() || null,
      phone: phone.trim() || null,
      image_paths: [...listing.image_paths, ...uploadedPaths],
    };

    if (geocoded) {
      await supabase.rpc('update_thrift_location', {
        p_id: id,
        p_lat: geocoded.lat,
        p_lng: geocoded.lng,
        p_address_line: geocoded.address_line,
        p_city: geocoded.city,
        p_state: geocoded.state,
        p_postal_code: geocoded.postal_code,
      });
    }

    const { error } = await supabase.from('thrift_listings').update(update).eq('id', id);
    setSaving(false);

    if (error) Alert.alert('Error', error.message);
    else router.back();
  };

  const deactivate = async () => {
    await supabase.from('thrift_listings').update({ status: 'inactive' }).eq('id', id);
    router.back();
  };

  if (loading) return <LoadingScreen />;
  if (!listing) return <Text style={styles.notFound}>Not found</Text>;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.typeRow}>
        {(['shop', 'booth'] as ThriftListingType[]).map((type) => (
          <Pressable
            key={type}
            style={[styles.typeBtn, listingType === type && styles.typeBtnActive]}
            onPress={() => setListingType(type)}
          >
            <Text style={[styles.typeText, listingType === type && styles.typeTextActive]}>
              {type === 'shop' ? 'Shop' : 'Booth'}
            </Text>
          </Pressable>
        ))}
      </View>

      <Input value={name} onChangeText={setName} placeholder="Name" />
      <Input value={description} onChangeText={setDescription} placeholder="Description" multiline />
      <Input value={hours} onChangeText={setHours} placeholder="Hours" />
      <Input value={website} onChangeText={setWebsite} placeholder="Website" />
      <Input value={phone} onChangeText={setPhone} placeholder="Phone" />
      <TagSelector selected={tags} onChange={setTags} />
      <ImagePickerGrid images={images} onChange={setImages} />
      <AddressInput
        initialQuery={`${listing.address_line}, ${listing.city}, ${listing.state}`}
        onGeocoded={setGeocoded}
      />
      <Button title="Save Changes" onPress={save} loading={saving} />
      <Button title="Deactivate Listing" variant="outline" onPress={deactivate} style={styles.deactivate} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16 },
  notFound: { padding: 24, textAlign: 'center' },
  typeRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  typeBtn: {
    flex: 1,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  typeBtnActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  typeText: { fontWeight: '600', color: COLORS.text },
  typeTextActive: { color: '#fff' },
  deactivate: { marginTop: 12 },
});
