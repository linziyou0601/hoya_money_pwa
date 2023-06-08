<template>
  <div class="container-fluid vh-100 text-primary bg-primary">
    <div class="row h-100">
      <div class="d-none d-md-flex col-auto m-0 p-0">
        <AppSidebar />
      </div>

      <div class="col m-0 p-0">
        <slot />
      </div>
    </div>

    <KeyboardModal v-if="keyboardData.showKeyboardModal">TEST</KeyboardModal>
  </div>
</template>

<script lang="ts" setup>
import KeyboardData from "~/models/keyboard_data";
const { useKeyboardData } = useStates();
const keyboardData: globalThis.Ref<KeyboardData> = useKeyboardData();

// onMounted(() => {
//   window.addEventListener('beforeunload', (event) => {
//     // 此处可以执行一些代码，例如询问用户是否确定离开页面
//     event.preventDefault()
//     event.returnValue = ''
//   })
// })
</script>

<style lang="scss">
body {
  font-family: SweiGothicCJKtc, system-ui, -apple-system, BlinkMacSystemFont,
    "Segoe UI", Roboto, Oxygen, Ubuntu, Cantarell, "Open Sans", "Helvetica Neue",
    sans-serif;
  word-break: break-all;
}

.vh-100 {
  height: 100dvh !important;
}

.lh-1 {
  line-height: 3rem;
}
.lh-2 {
  line-height: 2.5rem;
}
.lh-3 {
  line-height: 1.5rem;
}
.lh-4 {
  line-height: 1.25rem;
}
.lh-5 {
  line-height: 1rem;
}
.lh-6 {
  line-height: 0.75rem;
}

.fs-h1,
.df-h1 {
  font-size: 3rem;
}
.fs-h2,
.df-h2 {
  font-size: 2.5rem;
}
.fs-h3,
.df-h3 {
  font-size: 1.5rem;
}
.fs-h4,
.df-h4 {
  font-size: 1.25rem;
}
.fs-h5,
.df-h5 {
  font-size: 1rem;
}
.fs-h6,
.df-h6 {
  font-size: 0.75rem;
}

.fw-900 {
  font-weight: 900;
}
.fw-700 {
  font-weight: 700;
}
.fw-600 {
  font-weight: 600;
}
.fw-500 {
  font-weight: 500;
}
.fw-400 {
  font-weight: 400;
}
.fw-300 {
  font-weight: 300;
}
.fw-200 {
  font-weight: 200;
}
.fw-100 {
  font-weight: 100;
}

.cursor-pointer {
  cursor: pointer;
}

// Color Scheme
@each $mode, $colors in $color-theme {
  .#{$mode}-mode {
    // ------------------ Color ------------------
    ::-webkit-scrollbar {
      width: 5px;
    }

    /* Track */
    ::-webkit-scrollbar-track {
      background: map-get($colors, scrollbar-track) !important;
      border-radius: 2.5px;
    }

    /* Handle */
    ::-webkit-scrollbar-thumb {
      background: map-get($colors, scrollbar-thumb) !important;
      border-radius: 2.5px;
    }

    // ------------------ Color ------------------
    .text-primary {
      color: map-get($colors, fg-primary) !important;
    }
    .text-secondary {
      color: map-get($colors, fg-secondary) !important;
    }
    .text-accent {
      color: map-get($colors, fg-accent) !important;
    }
    .text-warning {
      color: map-get($colors, fg-warning) !important;
    }
    .text-info {
      color: map-get($colors, fg-info) !important;
    }
    .text-content {
      color: map-get($colors, fg-content) !important;
    }
    .text-gray {
      color: map-get($colors, fg-gray) !important;
    }

    // ------------------ Background ------------------
    .bg-primary {
      background-color: map-get($colors, bg-primary) !important;
    }
    .bg-secondary {
      background-color: map-get($colors, bg-secondary) !important;
    }
    .bg-lighten {
      background-color: map-get($colors, bg-lighten) !important;
    }
    .bg-neutral {
      background-color: map-get($colors, bg-neutral) !important;
    }
    .bg-shadow {
      box-shadow: 2px 2px 5px map-get($colors, bg-shadow) !important;
    }

    // ------------------ Bottom Nav ------------------
    #bottom-nav {
      height: 3rem;
      justify-content: center;
      border-radius: 1.5rem;
      background-color: map-get($colors, nav-bg) !important;
      color: map-get($colors, nav-fg) !important;
      box-shadow: 0px 0px 15px map-get($colors, nav-shadow) !important;

      .bottom-nav-main-icon {
        height: 3.5rem;
        width: 3.5rem;
        font-size: 1.5rem;
        margin-top: calc(-0.5rem / 2);
        margin-left: 0.5rem;
        margin-right: 0.5rem;
        border-radius: 50%;
        background-color: map-get($colors, nav-fg-selected) !important;
        color: map-get($colors, nav-fg-main) !important;
      }

      .bottom-nav-selected {
        background-color: map-get($colors, nav-bg-selected) !important;
        color: map-get($colors, nav-fg-selected) !important;
      }

      .bottom-nav-icon-wrapper {
        height: 3rem;
        width: 3rem;
        font-size: 1.25rem;
        padding: 0.3rem;
        color: map-get($colors, nav-fg);

        &.active {
          color: map-get($colors, nav-fg-selected) !important;

          & > .bottom-nav-icon {
            height: 100%;
            width: 100%;
            border-radius: 50%;
            background-color: map-get($colors, nav-bg-selected) !important;
          }
        }
      }
    }

    // ------------------ Sidebar Nav ------------------
    .nav-link.active {
      background-color: map-get($colors, fg-primary) !important;
      color: map-get($colors, bg-primary) !important;
    }

    // ------------------ Dialog ------------------
    .dialog-icon-style {
      width: 5rem;
      height: 5rem;
      border-radius: 50%;
      display: flex;
      justify-content: center;
      align-items: center;
      background-color: map-get($colors, dialog-icon-bg) !important;
      color: map-get($colors, dialog-icon-fg) !important;
      border: 3px solid map-get($colors, dialog-icon-fg) !important;
      font-size: 2rem;
    }

    .dialog-btn-primary {
      background-color: map-get($colors, bg-secondary) !important;
      color: map-get($colors, fg-primary) !important;
      border-radius: 0.75rem;
      border: none;

      &:hover {
        background-color: map-get($colors, bg-lighten) !important;
      }
    }

    .dialog-btn-close {
      width: 2rem;
      height: 2rem;
      border-radius: 50%;
      border: 1px solid map-get($colors, fg-gray) !important;
      display: flex;
      justify-content: center;
      align-items: center;
      margin: 0 auto;
      color: map-get($colors, fg-gray);
    }

    .modal-content {
      border: none;
      border-radius: 1.5rem;
      box-shadow: 0 0.5rem 1rem #00000026;
    }

    // ------------------ Component - Keyboard ------------------
    #keyboard-panel {
      position: fixed;
      z-index: 2147483647;
      left: 0;
      right: 0;
      bottom: 0;
      padding: 0;
      background-color: transparent !important;
    }

    #keyboard-content {
      height: 300px;
      width: 500px;
      margin: 0 auto 20px auto;
      border-radius: 1rem;
      box-shadow: 0px 0px 5px 2px rgba(0, 0, 0, 0.25);

      @media screen and (max-width: 768px) {
        width: calc(100% - 30px);
        margin: 0 15px 20px 15px;
      }

      .keyboard-btn-wrapper {
        border: none;
        padding: 3px !important;

        .keyboard-btn {
          width: 100%;
          height: 100%;
          display: flex;
          justify-content: center;
          align-items: center;
          border-radius: 0.75rem;
          background: map-get($colors, bg-secondary) !important;
          color: map-get($colors, fg-content) !important;
          font-size: 1.25rem;
          font-weight: 700;
          cursor: pointer;
        }

        .keyboard-btn-placeholder {
          width: 100%;
          height: 100%;
          background: transparent !important;
        }
      }
    }

    #keyboard-preview-text-wrapper {
      width: 100%;
      height: 100%;
      display: flex;
      justify-content: start;
      align-items: center;
      border-radius: 0.75rem;
      background-color: map-get($colors, bg-secondary) !important;

      & input {
        width: 100%;
        height: 100%;
        border: none;
        text-align: left;
        background-color: transparent !important;
        color: map-get($colors, fg-primary) !important;
        font-size: 1rem;
        font-weight: 500;

        &:focus {
          outline: none;
        }
      }
    }

    .keyboard-screen-offset {
      padding-bottom: 300px !important;
    }

    // ------------------ Component - IconColorPicker ------------------
    .icon-color-picker {
      width: 25px;
      height: 25px;

      input {
        -webkit-appearance: none;
        -moz-appearance: none;
        appearance: none;
        width: 25px;
        height: 25px;
        border-radius: 10px;
        border: 1px solid map-get($colors, dialog-icon-fg) !important;
        cursor: pointer;
        padding: 0;
        box-shadow: 0 0 5px 2px #00000048;

        &::-webkit-color-swatch {
          border-radius: 10px;
          border: none;
        }
        &::-moz-color-swatch {
          border-radius: 10px;
          border: none;
        }
      }
    }

    // ------------------ Component - SlidingSegmented ------------------
    .common-sliding-segmented-control {
      position: relative;
      display: flex;
      align-items: center;
      border-radius: 1.25rem;
      padding: 4px;
      background-color: map-get($colors, card-bg) !important;

      .common-sliding-segmented-control-item {
        height: 30px;
        flex: 1;
        display: flex;
        justify-content: center;
        align-items: center;
        border-radius: 1.25rem;
        padding: 0;
        font-size: 1rem;
        font-weight: 500;
        background-color: transparent;
        color: map-get($colors, fg-primary) !important;
        z-index: 2;

        &.active {
          color: map-get($colors, card-bg) !important;
          transition: color 0.5s ease-in-out;
        }
      }

      .common-sliding-segmented-control-thumb {
        position: absolute;
        height: 30px;
        padding: 0;
        border-radius: 1.25rem;
        background-color: map-get($colors, fg-primary) !important;
        transition: left 0.5s ease-in-out;
        z-index: 1;
      }
    }

    // ------------------ Component - SearchInput ------------------
    .search-input {
      width: 100%;
      height: 2.5rem;
      border-radius: 1.25rem;
      border: none;
      text-align: center;
      font-size: 1rem;
      font-weight: 500;
      background-color: map-get($colors, card-bg) !important;
      color: map-get($colors, fg-gray) !important;

      &:focus {
        outline: none;
      }
    }

    // ------------------ Component - TagInputGroup ------------------
    .input-group {
      display: flex;
      flex-direction: row;
      align-items: center;
      justify-content: center;
      border-radius: 1.25rem;
      border: none;
      padding: 0.25rem;
      background-color: map-get($colors, card-bg) !important;

      input {
        height: 100%;
        width: 100%;
        text-align: center;
        font-size: 1rem;
        font-weight: 500;
        border: none;
        padding: 0 1rem;
        background-color: map-get($colors, card-bg) !important;
        color: map-get($colors, fg-content) !important;

        &:focus {
          outline: none;
        }
      }

      .readonly-field {
        height: 100%;
        width: 100%;
        text-align: center;
        font-size: 1rem;
        font-weight: 500;
        border: none;
        padding: 0 1rem;
        background-color: map-get($colors, card-bg) !important;
        color: map-get($colors, fg-content) !important;
      }

      .tag {
        align-items: center;
        min-width: 7rem !important;
        text-align: center;
        font-size: 1rem;
        font-weight: 500;
        border-radius: 1rem;
        padding: 0.1rem 1rem;
        background-color: map-get($colors, bg-neutral) !important;
        color: map-get($colors, fg-content) !important;
      }
    }
  }
}
</style>
