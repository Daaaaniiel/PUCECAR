import { ReactNode } from 'react';
import { Modal, TouchableOpacity, StyleSheet, View } from 'react-native';
import { X } from 'lucide-react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';

interface CustomModalProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  message: string;
  type?: 'success' | 'error' | 'info' | 'warning' | 'confirmation';
  buttons?: ReactNode;
  showCloseButton?: boolean;
}

export default function CustomModal({
  visible,
  onClose,
  title,
  message,
  type = 'info',
  buttons,
  showCloseButton = true,
}: CustomModalProps) {
  const getIconColor = () => {
    switch (type) {
      case 'success': return '#10B981';
      case 'error': return '#EF4444';
      case 'warning': return '#F59E0B';
      case 'confirmation': return '#3B82F6';
      default: return '#00B0FF';
    }
  };

  const getBackgroundColor = () => {
    switch (type) {
      case 'success': return 'rgba(16, 185, 129, 0.1)';
      case 'error': return 'rgba(239, 68, 68, 0.1)';
      case 'warning': return 'rgba(245, 158, 11, 0.1)';
      case 'confirmation': return 'rgba(59, 130, 246, 0.1)';
      default: return 'rgba(0, 176, 255, 0.1)';
    }
  };

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <ThemedView style={[styles.container, { borderColor: getIconColor(), backgroundColor: getBackgroundColor() }]}>
          {showCloseButton && (
            <TouchableOpacity style={styles.closeButton} onPress={onClose}>
              <X size={20} color="#6B7280" />
            </TouchableOpacity>
          )}
          
          <ThemedText type="title" style={[styles.title, { color: getIconColor() }]}>
            {title}
          </ThemedText>
          
          <ThemedText style={styles.message}>
            {message}
          </ThemedText>
          
          {buttons && (
            <View style={styles.buttonsContainer}>
              {buttons}
            </View>
          )}
        </ThemedView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  container: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 16,
    padding: 24,
    borderWidth: 2,
    position: 'relative',
  },
  closeButton: {
    position: 'absolute',
    top: 16,
    right: 16,
    padding: 4,
    zIndex: 10,
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 12,
    textAlign: 'center',
  },
  message: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 22,
  },
  buttonsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
  },
});