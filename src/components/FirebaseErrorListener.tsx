'use client';

import { useEffect } from 'react';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';
import { useToast } from '@/hooks/use-toast';

export function FirebaseErrorListener() {
  const { toast } = useToast();

  useEffect(() => {
    const handlePermissionError = (error: FirestorePermissionError) => {
      // In production, you might not want to show this exact message to users.
      // But for development and agentive debugging, this is critical.
      toast({
        variant: "destructive",
        title: "Security Rules Denied Request",
        description: `Operation: ${error.context.operation} at ${error.context.path}. Check your Firestore rules.`,
      });
      
      // We throw the error so it shows up in the development overlay if enabled
      console.error('Firebase Permission Error Context:', error.context);
    };

    errorEmitter.on('permission-error', handlePermissionError);
    return () => {
      errorEmitter.off('permission-error', handlePermissionError);
    };
  }, [toast]);

  return null;
}
