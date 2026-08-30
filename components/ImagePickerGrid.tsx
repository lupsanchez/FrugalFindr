import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { COLORS } from '@/constants/AppConstants';

interface ImagePickerGridProps {
  images: string[];
  onChange: (images: string[]) => void;
  maxImages?: number;
}

export function ImagePickerGrid({ images, onChange, maxImages = 5 }: ImagePickerGridProps) {
  const pickImage = async () => {
    if (images.length >= maxImages) return;

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      quality: 0.8,
      selectionLimit: maxImages - images.length,
    });

    if (!result.canceled) {
      onChange([...images, ...result.assets.map((a) => a.uri)]);
    }
  };

  const removeImage = (index: number) => {
    onChange(images.filter((_, i) => i !== index));
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Photos ({images.length}/{maxImages})</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={styles.row}>
          {images.map((uri, index) => (
            <Pressable key={uri} onLongPress={() => removeImage(index)} style={styles.thumbWrap}>
              <Image source={{ uri }} style={styles.thumb} contentFit="cover" />
            </Pressable>
          ))}
          {images.length < maxImages && (
            <Pressable style={styles.addButton} onPress={pickImage}>
              <Text style={styles.addText}>+ Add</Text>
            </Pressable>
          )}
        </View>
      </ScrollView>
      {images.length > 0 && (
        <Text style={styles.hint}>Long-press a photo to remove it</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 8,
  },
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  thumbWrap: {
    borderRadius: 10,
    overflow: 'hidden',
  },
  thumb: {
    width: 90,
    height: 90,
    borderRadius: 10,
  },
  addButton: {
    width: 90,
    height: 90,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: COLORS.border,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surface,
  },
  addText: {
    color: COLORS.primary,
    fontWeight: '600',
  },
  hint: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 6,
  },
});
