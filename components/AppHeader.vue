<template>
  <header class="px-0">
    <nav class="navbar navbar-expand-sm bg-shadow">
      <div class="container-fluid justify-content-between">
        <div class="fs-h3 fw-700">
          {{ t(["navlink", $route.name].join(".")) }}
        </div>
        <div class="d-flex flex-row">
          <div v-for="(item, index) in headerIcons" :key="index" class="fs-h4 mx-2">
            <client-only>
              <font-awesome-icon
                class="mx-auto cursor-pointer"
                :icon="item.icon"
                @click="item.onClick"
              />
            </client-only>
          </div>
        </div>
      </div>
    </nav>

    <!-- ChooseModal -->
    <div v-if="showChooseModal">
      <ChoiceModal :modalData="choiceModalData" />
    </div>
  </header>
</template>

<script lang="ts" setup>
import JsonDataBundle from "~/models/json_data_bundle";

import HeaderIcon from "~/models/header_icon";
import ChoiceModalData from "~/models/choice_modal_data";
import ChoiceItem from "~/models/choice_item";
import LocaleItem from "~/models/locale_item";

import { useI18n } from "vue-i18n";
const { locale, t } = useI18n();

const colorMode = useColorMode();

const props = withDefaults(defineProps<{
  headerIcons?: HeaderIcon[],
}>(), {});

const headerIcons = computed(() => {
  return props.headerIcons ?? defaultHeaderButtonList;
});

// -------------------- Choose Data List --------------------
const localeItems: LocaleItem[] = JsonDataBundle.localeList;
const themeItems: ChoiceItem[] = JsonDataBundle.themeList.map((theme) => {
  return {
    text: t(theme.text),
    value: theme.value,
  };
});

// -------------------- Choose Modal --------------------
const choiceModalData = reactive(new ChoiceModalData());
const showChooseModal = ref(false);
const closeChooseModal = () => {
  showChooseModal.value = false;
};
const onLanguageSelected = (item: ChoiceItem) => {
  locale.value = (item as LocaleItem).localeValue;
  showChooseModal.value = false;
};
const onThemeSelected = (item: ChoiceItem) => {
  colorMode.preference = item.value ?? "system";
  showChooseModal.value = false;
};

// -------------------- Open Choose Modal --------------------
const showChooseLanguageModal = () => {
  choiceModalData.icon = ["fas", "language"];
  choiceModalData.title = t("dialog_title.choose_language");
  choiceModalData.items = localeItems;
  choiceModalData.onItemSelected = onLanguageSelected;
  choiceModalData.onModalClose = closeChooseModal;
  choiceModalData.searches = "";
  choiceModalData.showSearch = true;
  showChooseModal.value = true;
};
const showChooseThemeModal = () => {
  choiceModalData.icon = ["fas", "palette"];
  choiceModalData.title = t("dialog_title.choose_theme");
  choiceModalData.items = themeItems;
  choiceModalData.onItemSelected = onThemeSelected;
  choiceModalData.onModalClose = closeChooseModal;
  choiceModalData.searches = "";
  choiceModalData.showSearch = true;
  showChooseModal.value = true;
};

// -------------------- Header List --------------------
const defaultHeaderButtonList: HeaderIcon[] = [
  {
    icon: ["fas", "language"],
    onClick: showChooseLanguageModal,
  },
  {
    icon: ["fas", "palette"],
    onClick: showChooseThemeModal,
  },
];
</script>
