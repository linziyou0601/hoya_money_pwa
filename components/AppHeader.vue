<template>
  <header class="px-0">
    <nav class="navbar navbar-expand-sm bg-shadow">
      <div class="container-fluid d-block">
        <div class="row justify-content-center align-items-center">
          <div v-if="onBackClick" class="col text-start">
            <div class="d-inline fs-h4 mx-2 cursor-pointer" @click="onBackClick">
              <client-only>
                <font-awesome-icon :icon="['fas', 'arrow-left']" />
              </client-only>
            </div>
          </div>
          <div class="col-auto fs-h4 fw-700 text-content">
            <span :class="{
              'cursor-pointer': !!onHeaderClick,
            }" @click="onHeaderClick?.()">
              {{ headerTitle ?? t(["navlink", $route.name].join(".")) }}
            </span>
          </div>
          <div class="col text-end">
            <div
              v-for="(item, index) in headerIcons"
              :key="index"
              class="d-inline fs-h4 mx-2 cursor-pointer"
              @click="item.onClick"
            >
              <client-only>
                <font-awesome-icon :icon="item.icon" />
              </client-only>
            </div>
          </div>
        </div>
      </div>
    </nav>

    <!-- ChooseModal -->
    <ChoiceModal v-if="showChooseModal" :modal-data="choiceModalData" />
  </header>
</template>

<script lang="ts" setup>
import JsonDataBundle from "~/models/json_data_bundle";

import { useI18n } from "vue-i18n";
const { locale, t } = useI18n();
const { useDb } = useStates();
const db = useDb();

import HeaderIcon from "~/models/header_icon";
import ModalData from "~/models/modal_data";
import ChoiceItem from "~/models/choice_item";
import LocaleItem from "~/models/locale_item";

const upsertUserData = inject<() => void>("upsertUserData");

const props = withDefaults(defineProps<{
  headerTitle?: string,
  headerIcons?: HeaderIcon[],
  onHeaderClick?: () => void,
  onBackClick?: () => void,
}>(), {});

const headerIcons = computed(() => {
  return props.headerIcons ?? defaultHeaderButtonList;
});

// -------------------- Choose Data List --------------------
const localeItems: LocaleItem[] = JsonDataBundle.localeList;
const themeItems: ComputedRef<ChoiceItem[]> = computed(() => {
  const _ = locale.value;
  return JsonDataBundle.themeList.map((theme) => {
    return {
      text: t(theme.text),
      value: theme.value,
    };
  })
})

// -------------------- Choose Modal --------------------
const choiceModalData = reactive(new ModalData());
const showChooseModal = ref(false);
const closeChooseModal = () => {
  showChooseModal.value = false;
};
const onLanguageSelected = (item: ChoiceItem) => {
  db.value.userDao.userData.language = ((item as LocaleItem).localeValue);
  showChooseModal.value = false;
  upsertUserData?.();
};
const onThemeSelected = (item: ChoiceItem) => {
  db.value.userDao.userData.theme = item.value ?? "system";
  showChooseModal.value = false;
  upsertUserData?.();
};

// -------------------- Open Choose Modal --------------------
const showChooseLanguageModal = () => {
  choiceModalData.withIcon(["fas", "language"])
  .withTitle(t("dialog_title.choose_language"))
  .withItems(localeItems)
  .withOnItemSelected(onLanguageSelected)
  .withOnModalClose(closeChooseModal)
  .withSearches("")
  .withShowSearch(true);
  showChooseModal.value = true;
};
const showChooseThemeModal = () => {
  choiceModalData.withIcon(["fas", "palette"])
  .withTitle(t("dialog_title.choose_theme"))
  .withItems(themeItems.value)
  .withOnItemSelected(onThemeSelected)
  .withOnModalClose(closeChooseModal)
  .withSearches("")
  .withShowSearch(true);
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
