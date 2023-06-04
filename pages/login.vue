<template>
  <div class="container-fluid d-flex flex-column p-0 h-100">
    <div class="row flex-grow-1 m-0 p-2">
      <div>
        <h1>Setting</h1>
        <button class="btn button" @click="signIn" v-if="!firebaseUser">
          Log In
        </button>
        <button class="btn button" @click="signOut" v-if="firebaseUser">
          Sign out
        </button>
        <div v-if="firebaseUser">
          <img :src="firebaseUser.photoURL ?? ''" alt="user photo" />
        </div>
        <div v-else>User is signed out</div>
      </div>
    </div>
  </div>
</template>
  
<script lang="ts" setup>
const { signInWithGoogle, signOutUser } = useFirebaseAuth();
const { useFirebaseUser } = useStates();
const firebaseUser = useFirebaseUser();

const signIn = () => {
  signInWithGoogle();
};

const signOut = () => {
  signOutUser();
};
</script>
