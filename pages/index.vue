<template>
  <div class="container-fluid d-flex flex-column p-0 h-100">
    <!-- Header -->
    <div class="row m-0">
      <AppHeader />
    </div>

    <!-- Content -->
    <div class="row flex-grow-1 m-0 p-2">
      <div>
        <h1>Index</h1>
        <AppAlert> Index Page </AppAlert>
        <NuxtLink to="/overview" >個人總覽</NuxtLink>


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

    <!-- Footer -->
    <div class="d-flex d-md-none row m-0">
      <AppFooter />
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
