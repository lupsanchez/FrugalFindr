import { format } from 'date-fns';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text } from 'react-native';

import { AddressInput } from '@/components/AddressInput';
import { ImagePickerGrid } from '@/components/ImagePickerGrid';
import { TagSelector } from '@/components/TagSelector';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { COLORS } from '@/constants/AppConstants';
import { uploadImages } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { supabase } from '@/lib/supabase';
import type { GeocodeResult } from '@/lib/types/database';
import { getLimitsForTier } from '@/lib/subscription';

export default function NewYardSaleScreen() {
  const router = useRouter();
  const { user, profile } = useAuth();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [images, setImages] = useState<string[]>([]);
  const [startDate, setStartDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [startTime, setStartTime] = useState('08:00');
  const [endTime, setEndTime] = useState('14:00');
  const [geocoded, setGeocoded] = useState<GeocodeResult | null>(null);
  const [loading, setLoading] = useState(false);

  const tier = profile?.subscription_tier ?? 'free';

  const publish = async (asDraft: boolean) => {
    if (!user || !title.trim() || !geocoded) {
      Alert.alert('Missing info', 'Please fill in title and address.');
      return;
    }

    setLoading(true);

    const imagePaths = images.length > 0
      ? await uploadImages('yard-sale-images', user.id, images)
      : [];

    const startAt = new Date(`${startDate}T${startTime}:00`);
    const endAt = new Date(`${startDate}T${endTime}:00`);

    const { error } = await supabase.rpc('create_yard_sale', {
      p_title: title.trim(),
      p_description: description.trim() || null,
      p_start_at: startAt.toISOString(),
      p_end_at: endAt.toISOString(),
      p_lat: geocoded.lat,
      p_lng: geocoded.lng,
      p_address_line: geocoded.address_line,
      p_city: geocoded.city,
      p_state: geocoded.state,
      p_postal_code: geocoded.postal_code,
      p_tags: tags,
      p_image_paths: imagePaths,
      p_status: asDraft ? 'draft' : 'published',
    });

    setLoading(false);

    if (error) {
      Alert.alert('Error', error.message);
    } else {
      router.back();
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.note}>
        Your exact address stays hidden until the sale start time.
      </Text>

      <Input value={title} onChangeText={setTitle} placeholder="Sale title *" />
      <Input
        value={description}
        onChangeText={setDescription}
        placeholder="Description"
        multiline
        style={styles.textArea}
      />

      <TagSelector selected={tags} onChange={setTags} />
      <ImagePickerGrid images={images} onChange={setImages} />

      <Text style={styles.label}>Date & Time</Text>
      <Input value={startDate} onChangeText={setStartDate} placeholder="YYYY-MM-DD" />
      <Input value={startTime} onChangeText={setStartTime} placeholder="Start time (HH:MM)" />
      <Input value={endTime} onChangeText={setEndTime} placeholder="End time (HH:MM)" />

      <AddressInput onGeocoded={setGeocoded} />

      <Text style={styles.limit}>
        Plan limit: {getLimitsForTier(tier).yard_sales_per_month} yard sales/month
      </Text>

      <Button title="Publish Yard Sale" onPress={() => publish(false)} loading={loading} />
      <Button
        title="Save as Draft"
        variant="outline"
        onPress={() => publish(true)}
        disabled={loading}
        style={styles.draftBtn}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    padding: 16,
  },
  note: {
    backgroundColor: COLORS.primaryLight + '22',
    padding: 12,
    borderRadius: 10,
    color: COLORS.primary,
    marginBottom: 16,
    fontSize: 13,
  },
  label: {
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 8,
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  limit: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 12,
    textAlign: 'center',
  },
  draftBtn: {
    marginTop: 12,
  },
});
