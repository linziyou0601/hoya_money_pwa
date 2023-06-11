import { getAuth, Auth, onAuthStateChanged, signInWithRedirect, getRedirectResult, GoogleAuthProvider, signOut } from "firebase/auth";
import AppDataBundle from "~/models/app_data_bundle";

export default function () {
  const { useFirebaseUser, useAppDataBundle } = useStates();
  const firebaseUser = useFirebaseUser();
  const appDataBundle = useAppDataBundle();
  const { useApiPost } = useApi();

  // Call by plugins/firebase.client.ts
  const initUser = async (): Promise<void> => {
    const auth: Auth = getAuth();
    onAuthStateChanged(auth, (user) => {
      const router = useRouter();
      firebaseUser.value = user;
      if (user) {
        console.log(`user logged in, user = ${firebaseUser.value?.email}`)
        appDataBundle.value.getAllDataFromDb(
          useApiPost(AppDataBundle.API_GET_ALL_DATA, {})
        );
        router.push("/overview");
      } else {
        console.log('user logged out, redirecting to login...')
        router.push("/");
      }
    });
  };

  // Call by pages
  const signInWithGoogle = async (): Promise<void> => {
    const provider = new GoogleAuthProvider();
    const { $auth } = useNuxtApp();
    const auth: Auth = $auth as Auth;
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