import { format } from 'date-fns';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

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
import type { GeocodeResult, YardSale } from '@/lib/types/database';

export default function EditYardSaleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [sale, setSale] = useState<YardSale | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [images, setImages] = useState<string[]>([]);
  const [geocoded, setGeocoded] = useState<GeocodeResult | null>(null);
  const [neighborhood, setNeighborhood] = useState('');
  const [intersection, setIntersection] = useState('');
  const [landmark, setLandmark] = useState('');
  const [locationHint, setLocationHint] = useState('');
  const [shareFullAddress, setShareFullAddress] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function load() {
      const { data } = await supabase.from('yard_sales').select('*').eq('id', id).single();
      if (data) {
        const s = data as YardSale;
        setSale(s);
        setTitle(s.title);
        setDescription(s.description ?? '');
        setTags(s.tags);
        setImages(
          s.image_paths.map((p) => getStoragePublicUrl('yard-sale-images', p))
        );
        setNeighborhood(s.neighborhood ?? '');
        setIntersection(s.intersection ?? '');
        setLandmark(s.landmark ?? '');
        setLocationHint(s.location_hint ?? '');
        setShareFullAddress(s.share_full_address);
      }
      setLoading(false);
    }
    load();
  }, [id]);

  const save = async () => {
    if (!user || !sale) return;
    setSaving(true);

    const newLocalImages = images.filter((uri) => uri.startsWith('file://') || uri.startsWith('content://') || uri.startsWith('ph://'));
    const existingPaths = sale.image_paths;
    const uploadedPaths = newLocalImages.length > 0
      ? await uploadImages('yard-sale-images', user.id, newLocalImages)
      : [];

    const update: Record<string, unknown> = {
      title: title.trim(),
      description: description.trim() || null,
      tags,
      image_paths: [...existingPaths, ...uploadedPaths],
    };

    if (geocoded) {
      await supabase.rpc('update_yard_sale_location', {
        p_id: id,
        p_lat: geocoded.lat,
        p_lng: geocoded.lng,
        p_address_line: geocoded.address_line,
        p_city: geocoded.city,
        p_state: geocoded.state,
        p_postal_code: geocoded.postal_code,
        p_neighborhood: neighborhood.trim() || null,
        p_intersection: intersection.trim() || null,
        p_landmark: landmark.trim() || null,
        p_location_hint: locationHint.trim() || null,
        p_share_full_address: shareFullAddress,
      });
    } else {
      // Update location hints without changing geocoded address
      update.neighborhood = neighborhood.trim() || null;
      update.intersection = intersection.trim() || null;
      update.landmark = landmark.trim() || null;
      update.location_hint = locationHint.trim() || null;
      update.share_full_address = shareFullAddress;
    }

    const { error } = await supabase.from('yard_sales').update(update).eq('id', id);
    setSaving(false);

    if (error) Alert.alert('Error', error.message);
    else router.back();
  };

  const cancel = async () => {
    await supabase.from('yard_sales').update({ status: 'cancelled' }).eq('id', id);
    router.back();
  };

  if (loading) return <LoadingScreen />;
  if (!sale) return <Text style={styles.notFound}>Not found</Text>;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Input value={title} onChangeText={setTitle} placeholder="Title" />
      <Input value={description} onChangeText={setDescription} placeholder="Description" multiline />
      <TagSelector selected={tags} onChange={setTags} />
      <ImagePickerGrid images={images} onChange={setImages} />
      <AddressInput
        initialQuery={`${sale.address_line}, ${sale.city}, ${sale.state}`}
        onGeocoded={setGeocoded}
      />
      
      <Text style={styles.sectionTitle}>Location Hints (Optional)</Text>
      <Input
        value={neighborhood}
        onChangeText={setNeighborhood}
        placeholder="Neighborhood (e.g., Downtown, Oak Park)"
      />
      <Input
        value={intersection}
        onChangeText={setIntersection}
        placeholder="Cross street (e.g., near Main & Oak)"
      />
      <Input
        value={landmark}
        onChangeText={setLandmark}
        placeholder="Nearby landmark (e.g., across from City Hall)"
      />
      <Input
        value={locationHint}
        onChangeText={setLocationHint}
        placeholder="Other location hint"
        multiline
      />

      <View style={styles.switchRow}>
        <View style={styles.switchLabel}>
          <Text style={styles.switchText}>Share full address when sale starts</Text>
        </View>
        <Switch
          value={shareFullAddress}
          onValueChange={setShareFullAddress}
          trackColor={{ false: COLORS.border, true: COLORS.primaryLight }}
          thumbColor={shareFullAddress ? COLORS.primary : COLORS.textSecondary}
        />
      </View>

      <Text style={styles.meta}>
        Scheduled: {format(new Date(sale.start_at), 'MMM d, h:mm a')} –{' '}
        {format(new Date(sale.end_at), 'h:mm a')}
      </Text>
      <Button title="Save Changes" onPress={save} loading={saving} />
      <Button title="Cancel Listing" variant="outline" onPress={cancel} style={styles.cancelBtn} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16 },
  notFound: { padding: 24, textAlign: 'center' },
  meta: { color: COLORS.textSecondary, marginBottom: 16, fontSize: 13 },
  cancelBtn: { marginTop: 12 },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
    marginTop: 8,
    marginBottom: 8,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    padding: 14,
    borderRadius: 10,
    marginBottom: 16,
  },
  switchLabel: {
    flex: 1,
    marginRight: 12,
  },
  switchText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
  },
});
