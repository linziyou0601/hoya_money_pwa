<template>
  <div
    class="modal fade show"
    style="display: block"
    tabindex="-1"
    role="dialog"
  >
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content bg-primary frosted-glass alpha-75">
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

@each $mode, $colors in $color-theme {
  .#{$mode}-mode {
    // ------------------ Loading Spinner ------------------
    .loading-spinner {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;

      @keyframes spin {
        0% {
          transform: rotate(0deg);
        }
        100% {
          transform: rotate(360deg);
        }
      }

      .spinner {
        width: 50px;
        height: 50px;
        border: 4px solid map-get($colors, loading-bg);
        border-top-color: map-get($colors, loading-fg);
        border-radius: 50%;
        animation: spin 1s linear infinite;
      }

      .text {
        margin-top: 0.5rem;
        font-size: 1rem;
        color: map-get($colors, fg-gray);
        text-align: center;
      }
    }
  }
}
</style>
