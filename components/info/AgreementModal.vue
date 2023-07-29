<template>
  <TemplateModal :top-modal="true" :modal-data="modalData">
    <div class="col text-left">
      <div class="agreement-text">
        {{ t("message.agreement") }}
      </div>
      <button
        class="btn fw-700 terms-button w-100"
        @click="onShowPrivacyPolicyModal"
      >
        {{ t("title.privacy_policy") }}
      </button>
      <button
        class="btn fw-700 terms-button w-100"
        @click="onShowTermsOfServiceModal"
      >
        {{ t("title.terms_of_service") }}
      </button>
    </div>

    <!-- ------------------------------ Modal Area ------------------------------ -->
    <!-- PrivacyPolicyModal -->
    <InfoPrivacyPolicyModal
      v-if="showPrivacyPolicyModal"
      :on-close="onClosePrivacyPolicyModal"
    />

    <!-- TermsOfServiceModal -->
    <InfoTermsOfServiceModal
      v-if="showTermsOfServiceModal"
      :on-close="onCloseTermsOfServiceModal"
    />
  </TemplateModal>
</template>

<script lang="ts" setup>
import ModalData from "~/models/modal_data";

import { useI18n } from "vue-i18n";
const { t } = useI18n();

const props = withDefaults(
  defineProps<{
    onDisagree: () => void;
    onAgree: () => void;
  }>(),
  {}
);

const modalData = computed(() =>
  new ModalData()
    .withTitle(t("title.agreement"))
    .withIcon(["fas", "user-shield"])
    .withActions([
      {
        text: t("title.disagree"),
        style: "action-btn-accent",
        onClick: props.onDisagree,
      },
      {
        text: t("title.agree"),
        style: "action-btn-primary",
        onClick: props.onAgree,
      },
    ])
);

// -------------------- PrivacyPolicyModal --------------------
const showPrivacyPolicyModal = ref(false);
const onShowPrivacyPolicyModal = () => {
  showPrivacyPolicyModal.value = true;
};
const onClosePrivacyPolicyModal = () => {
  showPrivacyPolicyModal.value = false;
};

// -------------------- TermsOfServiceModal --------------------
const showTermsOfServiceModal = ref(false);
const onShowTermsOfServiceModal = () => {
  showTermsOfServiceModal.value = true;
};
const onCloseTermsOfServiceModal = () => {
  showTermsOfServiceModal.value = false;
};
</script>

<style lang="scss" scoped>
@each $mode, $colors in $color-theme {
  .#{$mode}-mode {
    .agreement-text {
      font-size: 1rem;
      color: map-get($colors, fg-content) !important;
    }

    .terms-button {
      margin-top: 1rem;
      padding: 0.5rem 1rem;
      border-radius: 0.75rem;
      border: none;
      background-color: map-get($colors, bg-secondary) !important;
      color: map-get($colors, fg-primary) !important;

      &:hover {
        background-color: darken(map-get($colors, bg-secondary), 1%) !important;
      }
    }
  }
}
</style>
