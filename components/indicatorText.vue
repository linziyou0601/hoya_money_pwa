<template>
    <div class="col-auto">
        <div class="d-flex justify-content-center align-items-center">
            <div class="col-auto me-1">
                <div class="indicator" :class="indicatorStyle"></div>
            </div>
            <div class="col-auto" :class="textStyle">
                {{ text }}
            </div>
        </div>
    </div>
</template>

<script lang="ts" setup>
const props = withDefaults(
  defineProps<{
    text: string;
    textStyle: string;
    indicatorStyle: string;
  }>(),
  {}
);
</script>

<style lang="scss" scoped>

@each $mode, $colors in $color-theme {
    .#{$mode}-mode {
        .indicator {
            width: 0.5rem;
            height: 0.5rem;
            border-radius: 50%;
        }
    }
}
</style>