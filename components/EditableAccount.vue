<template>
    <div>
        <input :value="content" @input="$emit('update-content', $event)" />
    </div>
</template>

<script lang='ts' setup>
const props = defineProps({
  content: {
    type: String,
    required: true,
  },
});

const emit = defineEmits(["update-content"]);

</script>