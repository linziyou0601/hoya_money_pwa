import { getAuth, Auth, onAuthStateChanged, signInWithRedirect, getRedirectResult, GoogleAuthProvider, signOut } from "firebase/auth";

export default function () {
  const { useFirebaseUser } = useStates();
  const firebaseUser = useFirebaseUser();

  // Call by plugins/firebase.client.ts
  const initUser = async (): Promise<void> => {
    const auth: Auth = getAuth();
    onAuthStateChanged(auth, (user) => {
      const router = useRouter();
      firebaseUser.value = user;
      if (user) {
        console.log(`user logged in, user = ${firebaseUser.value?.email}`)
      } else {
        console.log('user logged out, redirecting to login...')
        router.push("/login");
      }
    });
  };

  // Call by pages
  const signInWithGoogle = async (): Promise<void> => {
    const provider = new GoogleAuthProvider();
    const { $auth } = useNuxtApp();
    const auth: Auth = $auth as Auth;
    console.log('currentUser = ', auth?.currentUser);
    console.log('firebaseUser = ', firebaseUser.value);
    if (firebaseUser.value) {
      return;
    }

    signInWithRedirect(auth, provider);
  }

  // Call by pages
  const signOutUser = async (): Promise<void> => {
    const { $auth } = useNuxtApp();
    const auth: Auth = $auth as Auth;
    signOut(auth)
      .catch(error => {
      const errorCode = error.code;
      const errorMessage = error.message;
      console.error(errorCode, errorMessage)
    });
  };

  return {
    initUser,
    signInWithGoogle,
    signOutUser
  }
}