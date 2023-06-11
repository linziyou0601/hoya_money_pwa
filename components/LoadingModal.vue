<template>
  <div
    class="modal fade show"
    style="display: block"
    tabindex="-1"
    role="dialog"
  >
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content bg-primary">
        <div class="modal-body py-5">
            <div class="loading-spinner">
                <div class="spinner"></div>
                <div class="text">Loading...</div>
            </div>
        </div>
      </div>
    </div>
  </div>
  <div class="modal-backdrop fade show"></div>
</template>
    
<style lang="scss" scoped>
.modal {
  z-index: 99999999;
}
.modal-backdrop {
  z-index: 99999998;
}
</style>