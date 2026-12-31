import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: null,
  };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error instanceof Error ? error.message : 'Terjadi kesalahan tak terduga.',
    };
  }

  private handleReset = () => {
    this.setState({ hasError: false, errorMessage: null });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <View style={styles.root}>
        <View style={styles.card}>
          <Text style={styles.title}>UPS! ADA KENDALA</Text>
          <Text style={styles.desc}>
            Aplikasi mengalami gangguan tak terduga. Data SQLite lokalmu tetap aman.
          </Text>
          {this.state.errorMessage ? (
            <Text style={styles.detail} numberOfLines={3}>
              {this.state.errorMessage}
            </Text>
          ) : null}
          <Pressable
            onPress={this.handleReset}
            accessibilityRole="button"
            accessibilityLabel="Muat ulang aplikasi"
            style={({ pressed }) => [styles.btn, pressed && styles.btnPressed]}
          >
            <Text style={styles.btnText}>COBA LAGI</Text>
          </Pressable>
        </View>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#141020',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#221C35',
    borderWidth: 2,
    borderColor: '#FFD166',
    padding: 20,
    gap: 12,
    alignItems: 'center',
  },
  title: {
    color: '#FFD166',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 1,
    textAlign: 'center',
  },
  desc: {
    color: '#F8F3D4',
    fontSize: 13.5,
    textAlign: 'center',
    lineHeight: 20,
  },
  detail: {
    color: '#9C8EBA',
    fontSize: 11.5,
    textAlign: 'center',
  },
  btn: {
    marginTop: 4,
    minHeight: 48,
    minWidth: 160,
    paddingHorizontal: 18,
    backgroundColor: '#FFD166',
    borderWidth: 2,
    borderColor: '#F8F3D4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPressed: {
    opacity: 0.8,
  },
  btnText: {
    color: '#141020',
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
});
