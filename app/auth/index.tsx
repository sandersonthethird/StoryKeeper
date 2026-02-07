import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { useAuth } from '../../contexts/AuthContext';
import { useRouter } from 'expo-router';
import { Colors, theme } from '../../constants/Colors';
import { BookOpen, Calendar } from 'lucide-react-native';

export default function AuthScreen() {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [loading, setLoading] = useState(false);
  
  const { signUp, signIn, user, needsProfileSetup } = useAuth();
  const router = useRouter();

  // Redirect if already authenticated
  React.useEffect(() => {
    if (user && !needsProfileSetup) {
      router.replace('/(tabs)');
    }
  }, [user, needsProfileSetup]);

  // Pre-fill email if user needs profile setup
  React.useEffect(() => {
    if (needsProfileSetup && user?.email) {
      setEmail(user.email);
    }
  }, [needsProfileSetup, user]);

  const handleSubmit = async () => {
    if (loading) return;
    
    if (!email || !password || ((isSignUp || needsProfileSetup) && (!firstName || !lastName || !dateOfBirth))) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    // Validate date of birth format for sign up
    if ((isSignUp || needsProfileSetup) && !isValidDate(dateOfBirth)) {
      Alert.alert('Error', 'Please enter a valid date of birth (MM-DD-YYYY)');
      return;
    }

    setLoading(true);

    try {
      let result;
      
      if (needsProfileSetup) {
        result = await completeProfileSetup(firstName, lastName, convertDateFormat(dateOfBirth));
      } else if (isSignUp) {
        result = await signUp(email, password, firstName, lastName, convertDateFormat(dateOfBirth));
      } else {
        result = await signIn(email, password);
      }
      
      const { error } = result;

      if (error) {
        // If user already exists during signup, switch to sign in
        if (isSignUp && error.isExistingUser) {
          setIsSignUp(false);
          Alert.alert('Account Exists', 'An account with this email already exists. Please sign in with your password.');
          return;
        }
        Alert.alert('Error', error.message);
      } else {
        // Let the auth state change handle the redirect for both cases
        // This ensures profile is loaded before redirecting
      }
    } catch (error) {
      Alert.alert('Error', 'Something went wrong. Please try again.');
    }

    setLoading(false);
  };

  const convertDateFormat = (mmddyyyy: string) => {
    // Convert MM-DD-YYYY to YYYY-MM-DD for database storage
    const parts = mmddyyyy.split('-');
    return `${parts[2]}-${parts[0]}-${parts[1]}`;
  };

  const isValidDate = (dateString: string) => {
    const regex = /^\d{2}-\d{2}-\d{4}$/;
    if (!regex.test(dateString)) return false;
    
    // Convert MM-DD-YYYY to YYYY-MM-DD for Date constructor
    const parts = dateString.split('-');
    const date = new Date(`${parts[2]}-${parts[0]}-${parts[1]}`);
    const today = new Date();
    
    // Check if date is valid and not in the future
    return date instanceof Date && !isNaN(date.getTime()) && date <= today;
  };

  const formatDateInput = (text: string) => {
    // Handle backspace - if text is shorter than current, allow it
    if (text.length < dateOfBirth.length) {
      return text;
    }
    
    // Remove non-numeric characters except dashes
    const cleaned = text.replace(/[^\d-]/g, '');
    
    // Remove extra dashes
    const digitsOnly = cleaned.replace(/-/g, '');
    
    // Format as MM-DD-YYYY
    if (digitsOnly.length >= 8) {
      return `${digitsOnly.slice(0, 2)}-${digitsOnly.slice(2, 4)}-${digitsOnly.slice(4, 8)}`;
    } else if (digitsOnly.length >= 4) {
      return `${digitsOnly.slice(0, 2)}-${digitsOnly.slice(2, 4)}-${digitsOnly.slice(4)}`;
    } else if (digitsOnly.length >= 2) {
      return `${digitsOnly.slice(0, 2)}-${digitsOnly.slice(2)}`;
    }
    return digitsOnly;
  };

  return (
    <View style={styles.container}>
      <KeyboardAvoidingView 
        style={styles.keyboardContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        <ScrollView 
          style={styles.scrollContainer} 
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
        <View style={styles.header}>
          <View style={styles.iconContainer}>
            <BookOpen size={48} color={Colors.primary[600]} strokeWidth={2} />
          </View>
          <Text style={styles.title}>My Life Stories</Text>
          <Text style={styles.subtitle}>
            Preserve your precious memories for future generations
          </Text>
        </View>

        <View style={styles.form}>
          {(isSignUp || needsProfileSetup) && (
            <View style={styles.inputContainer}>
              <Text style={styles.label}>First Name</Text>
              <TextInput
                style={styles.input}
                value={firstName}
                onChangeText={setFirstName}
                placeholder="Enter your first name"
                placeholderTextColor={Colors.neutral[400]}
              />
            </View>
          )}

          {(isSignUp || needsProfileSetup) && (
            <View style={styles.inputContainer}>
              <Text style={styles.label}>Last Name</Text>
              <TextInput
                style={styles.input}
                value={lastName}
                onChangeText={setLastName}
                placeholder="Enter your last name"
                placeholderTextColor={Colors.neutral[400]}
              />
            </View>
          )}

          {(isSignUp || needsProfileSetup) && (
            <View style={styles.inputContainer}>
              <Text style={styles.label}>Date of Birth</Text>
              <View style={styles.dateInputContainer}>
                <Calendar size={20} color={Colors.neutral[400]} strokeWidth={2} />
                <TextInput
                  style={styles.dateInput}
                  value={dateOfBirth}
                  onChangeText={(text) => setDateOfBirth(formatDateInput(text))}
                  placeholder="MM-DD-YYYY"
                  placeholderTextColor={Colors.neutral[400]}
                  keyboardType="numeric"
                  maxLength={10}
                />
              </View>
            </View>
          )}

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Email</Text>
            <TextInput
              style={[styles.input, needsProfileSetup && styles.inputDisabled]}
              value={email}
              onChangeText={setEmail}
              placeholder="Enter your email"
              placeholderTextColor={Colors.neutral[400]}
              keyboardType="email-address"
              autoCapitalize="none"
              editable={!needsProfileSetup}
            />
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Password</Text>
            <TextInput
              style={[styles.input, needsProfileSetup && styles.inputDisabled]}
              value={password}
              onChangeText={setPassword}
              placeholder="Enter your password"
              placeholderTextColor={Colors.neutral[400]}
              secureTextEntry
              editable={!needsProfileSetup}
            />
          </View>

          <View style={styles.buttonContainer}>
          <TouchableOpacity 
            style={[styles.button, loading && styles.buttonDisabled]} 
            onPress={handleSubmit}
            disabled={loading}
          >
            <Text style={styles.buttonText}>
              {loading ? 'Please wait...' : 
               needsProfileSetup ? 'Complete Setup' :
               (isSignUp ? 'Start My Journey' : 'Welcome Back')}
            </Text>
          </TouchableOpacity>

          {!needsProfileSetup && (
            <TouchableOpacity 
              style={styles.switchButton}
              onPress={() => setIsSignUp(!isSignUp)}
            >
              <Text style={styles.switchText}>
                {isSignUp 
                  ? 'Already have an account? Sign in'
                  : "Don't have an account? Get started"
                }
              </Text>
            </TouchableOpacity>
          )}
          </View>
        </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.primary[50],
  },
  keyboardContainer: {
    flex: 1,
  },
  scrollContainer: {
    flex: 1,
  },
  content: {
    padding: theme.spacing.lg,
    paddingTop: theme.spacing.xxl,
    paddingBottom: Platform.OS === 'ios' ? theme.spacing.xxl : theme.spacing.lg,
  },
  header: {
    alignItems: 'center',
    marginBottom: theme.spacing.xl,
  },
  iconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Colors.primary[100],
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: theme.spacing.lg,
  },
  title: {
    ...theme.typography.largeTitle,
    color: Colors.primary[800],
    textAlign: 'center',
    marginBottom: theme.spacing.sm,
  },
  subtitle: {
    ...theme.typography.body,
    color: Colors.neutral[600],
    textAlign: 'center',
    lineHeight: 24,
  },
  form: {
    backgroundColor: 'white',
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.lg,
    shadowColor: Colors.neutral[900],
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  inputContainer: {
    marginBottom: theme.spacing.lg,
  },
  label: {
    ...theme.typography.title3,
    color: Colors.neutral[700],
    marginBottom: theme.spacing.sm,
  },
  input: {
    ...theme.typography.body,
    borderWidth: 2,
    borderColor: Colors.neutral[200],
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    backgroundColor: 'white',
    color: Colors.neutral[800],
  },
  dateInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: Colors.neutral[200],
    borderRadius: theme.borderRadius.md,
    paddingHorizontal: theme.spacing.md,
    backgroundColor: 'white',
  },
  dateInput: {
    ...theme.typography.body,
    flex: 1,
    padding: theme.spacing.md,
    color: Colors.neutral[800],
    marginLeft: theme.spacing.sm,
  },
  inputDisabled: {
    backgroundColor: Colors.neutral[50],
    color: Colors.neutral[500],
  },
  buttonContainer: {
    paddingTop: theme.spacing.md,
  },
  button: {
    backgroundColor: Colors.primary[600],
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.lg,
    alignItems: 'center',
    marginBottom: theme.spacing.lg,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    ...theme.typography.title3,
    color: 'white',
    fontWeight: '600',
  },
  switchButton: {
    alignItems: 'center',
    padding: theme.spacing.sm,
  },
  switchText: {
    ...theme.typography.body,
    color: Colors.primary[600],
    textDecorationLine: 'underline',
  },
});