import { Alert, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useState } from 'react';

import { Button } from '@/components/ui/Button';
import { COLORS } from '@/constants/AppConstants';
import { trackFunnel } from '@/lib/analytics';
import { useAuth } from '@/lib/auth-context';
import { supabase } from '@/lib/supabase';

const REASONS = [
  { id: 'spam', label: 'Spam' },
  { id: 'inappropriate', label: 'Inappropriate' },
  { id: 'misleading', label: 'Misleading' },
  { id: 'safety', label: 'Safety concern' },
  { id: 'other', label: 'Other' },
] as const;

interface ReportListingButtonProps {
  listingType: 'yard_sale' | 'thrift';
  listingId: string;
}

export function ReportListingButton({ listingType, listingId }: ReportListingButtonProps) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<(typeof REASONS)[number]['id']>('spam');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!user) {
      Alert.alert('Sign in required', 'Please sign in to report a listing.');
      return;
    }

    setLoading(true);
    const { error } = await supabase.from('listing_reports').insert({
      reporter_id: user.id,
      listing_type: listingType,
      listing_id: listingId,
      reason,
    });
    setLoading(false);

    if (error) {
      Alert.alert('Could not submit', error.message);
      return;
    }

    trackFunnel('report_submitted', { listingType, listingId, reason });
    setOpen(false);
    Alert.alert('Thanks', 'Your report was submitted for review.');
  };

  return (
    <>
      <Button title="Report listing" variant="outline" onPress={() => setOpen(true)} />
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={styles.overlay}>
          <View style={styles.sheet}>
            <Text style={styles.title}>Report this listing</Text>
            {REASONS.map((r) => (
              <Pressable
                key={r.id}
                style={[styles.reason, reason === r.id && styles.reasonActive]}
                onPress={() => setReason(r.id)}
              >
                <Text style={[styles.reasonText, reason === r.id && styles.reasonTextActive]}>
                  {r.label}
                </Text>
              </Pressable>
            ))}
            <Button title="Submit report" onPress={submit} loading={loading} />
            <Button title="Cancel" variant="outline" onPress={() => setOpen(false)} style={styles.cancel} />
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    padding: 24,
  },
  sheet: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 20,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 12,
    color: COLORS.text,
  },
  reason: {
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 8,
  },
  reasonActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  reasonText: {
    color: COLORS.text,
    fontWeight: '600',
  },
  reasonTextActive: {
    color: '#fff',
  },
  cancel: {
    marginTop: 8,
  },
});
