<template>
  <div class="container-fluid vh-100 content-bg-color text-primary">
    <div class="row h-100">
      <div class="d-none d-md-flex col-auto m-0 p-0">
        <AppSidebar />
      </div>

      <div class="col m-0 p-0">
        <slot />
      </div>
    </div>
  </div>
</template>

<style lang="scss">
body {
  font-family: SweiGothicCJKtc, system-ui, -apple-system, BlinkMacSystemFont,
    "Segoe UI", Roboto, Oxygen, Ubuntu, Cantarell, "Open Sans", "Helvetica Neue",
    sans-serif;
}

::-webkit-scrollbar {
  width: 8px;
}

/* Track */
::-webkit-scrollbar-track {
  background: #171C24;
  border-radius: 4px;
}

/* Handle */
::-webkit-scrollbar-thumb {
  background: #0E1115;
  border-radius: 4px;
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

.fs-h1 {
  font-size: 3rem;
}
.fs-h2 {
  font-size: 2.5rem;
}
.fs-h3 {
  font-size: 1.5rem;
}
.fs-h4 {
  font-size: 1.25rem;
}
.fs-h5 {
  font-size: 1rem;
}
.fs-h6 {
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
    .text-primary {
      color: map-get($colors, primary) !important;
    }
    .text-title {
      color: map-get($colors, title-text) !important;
    }
    .text-content {
      color: map-get($colors, content-text) !important;
    }

    .content-bg-color {
      background-color: map-get($colors, content-background) !important;
    }
    .content-bg-color-lighten {
      background-color: map-get($colors, content-background-lighten) !important;
    }
    .dialog-icon-style {
      background-color: #1b4f71 !important;
      color: #ffffff !important;
      border: 3px solid #ffffff !important;
      font-size: 2rem;
    }

    .background-shadow {
      box-shadow: 2px 2px 5px map-get($colors, background-shadow) !important;
    }

    #bottom-nav {
      height: 3rem;
      justify-content: center;
      border-radius: 1.5rem;
      background-color: map-get($colors, bottom-nav-bar-color) !important;
      box-shadow: 0px
        0px
        15px
        map-get($colors, bottom-nav-bar-shadow) !important;

      .bottom-nav-main-icon {
        height: 3.5rem;
        width: 3.5rem;
        font-size: 1.5rem;
        margin-top: calc(-0.5rem / 2);
        margin-left: 0.5rem;
        margin-right: 0.5rem;
        border-radius: 50%;
        background-color: map-get(
          $colors,
          bottom-nav-bar-icon-selected
        ) !important;
        color: #ffffff !important;
      }
      .bottom-nav-icon-wrapper {
        height: 3rem;
        width: 3rem;
        font-size: 1.25rem;
        padding: 0.3rem;
        color: map-get($colors, bottom-nav-bar-icon-unselected);

        &.active {
          color: map-get($colors, bottom-nav-bar-icon-selected) !important;

          & > .bottom-nav-icon {
            height: 100%;
            width: 100%;
            border-radius: 50%;
            background-color: map-get(
              $colors,
              bottom-nav-bar-icon-selected-background
            ) !important;
          }
        }
      }
    }

    .nav-link.active {
      background-color: map-get($colors, primary) !important;
      color: map-get($colors, content-background) !important;
    }

    .btn-dialog-primary {
      background-color: map-get($colors, content-background-lighten) !important;
      color: map-get($colors, primary) !important;
      border: none;

      &:hover {
        background-color: map-get(
          $colors,
          content-background-lighten-hover
        ) !important;
      }
    }

    .search-input {
      width: 100%;
      height: 2.5rem;
      border-radius: 1.25rem;
      border: none;
      text-align: center;
      font-size: 1rem;
      font-weight: 500;
      background-color: map-get($colors, card-background) !important;
      color: map-get($colors, gray-text) !important;

      &:focus {
        outline: none;
      }
    }
  }
}
</style>
