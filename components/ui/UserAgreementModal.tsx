import { useState } from 'react';
import { Alert, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { COLORS } from '@/constants/AppConstants';
import { supabase } from '@/lib/supabase';

const TERMS_VERSION = '2026-07-29';
const TERMS_URL = 'https://frugalfindr.com/terms';
const PRIVACY_URL = 'https://frugalfindr.com/privacy';

interface UserAgreementModalProps {
  visible: boolean;
  onAccept: () => void;
  onDecline: () => void;
}

export function UserAgreementModal({ visible, onAccept, onDecline }: UserAgreementModalProps) {
  const [loading, setLoading] = useState(false);

  const handleAccept = async () => {
    setLoading(true);
    try {
      const { error } = await supabase.rpc('record_user_agreement', {
        p_terms_version: TERMS_VERSION,
        p_accepted: true,
      });

      if (error) {
        throw error;
      }

      onAccept();
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to record agreement. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleDecline = async () => {
    Alert.alert(
      'Terms Required',
      'You must accept the Terms of Service and Privacy Policy to use FrugalFindr. Declining will sign you out.',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: async () => {
            setLoading(true);
            try {
              await supabase.rpc('record_user_agreement', {
                p_terms_version: TERMS_VERSION,
                p_accepted: false,
              });
            } catch (error) {
              console.error('Failed to record decline:', error);
            }
            onDecline();
            setLoading(false);
          },
        },
      ]
    );
  };

  const openLink = (url: string) => {
    Linking.openURL(url).catch(() => {
      Alert.alert('Error', 'Could not open the link. Please try again.');
    });
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <View style={styles.container}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <Text style={styles.title}>Welcome to FrugalFindr!</Text>

          <Text style={styles.body}>
            Before you continue, please review and accept our Terms of Service and Privacy Policy.
          </Text>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>What you should know:</Text>
            <Text style={styles.bullet}>• How we collect and use your data</Text>
            <Text style={styles.bullet}>• Your rights and responsibilities</Text>
            <Text style={styles.bullet}>• How yard sale locations are time-gated for privacy</Text>
            <Text style={styles.bullet}>• Subscription terms and freemium limits</Text>
          </View>

          <View style={styles.linkContainer}>
            <Pressable onPress={() => openLink(TERMS_URL)}>
              <Text style={styles.link}>Read Terms of Service →</Text>
            </Pressable>
            <Pressable onPress={() => openLink(PRIVACY_URL)}>
              <Text style={styles.link}>Read Privacy Policy →</Text>
            </Pressable>
          </View>

          <Text style={styles.consent}>
            By tapping "I Accept", you agree to our Terms of Service and acknowledge our Privacy
            Policy.
          </Text>
        </ScrollView>

        <View style={styles.buttonContainer}>
          <Button title="I Accept" onPress={handleAccept} loading={loading} />
          <Pressable onPress={handleDecline} disabled={loading} style={styles.declineButton}>
            <Text style={styles.declineText}>Decline</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    padding: 24,
    paddingBottom: 140,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: COLORS.primary,
    textAlign: 'center',
    marginBottom: 16,
  },
  body: {
    fontSize: 16,
    color: COLORS.text,
    lineHeight: 24,
    marginBottom: 24,
  },
  section: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 12,
  },
  bullet: {
    fontSize: 15,
    color: COLORS.textSecondary,
    lineHeight: 22,
    marginBottom: 8,
  },
  linkContainer: {
    gap: 12,
    marginBottom: 24,
  },
  link: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.primary,
    textDecorationLine: 'underline',
  },
  consent: {
    fontSize: 14,
    color: COLORS.textSecondary,
    lineHeight: 20,
    textAlign: 'center',
  },
  buttonContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 24,
    backgroundColor: COLORS.background,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    gap: 12,
  },
  declineButton: {
    padding: 14,
    alignItems: 'center',
  },
  declineText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
});
