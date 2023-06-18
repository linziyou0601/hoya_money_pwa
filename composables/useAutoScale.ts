export default function () {
  const typeMap = {
    'df-h1': {
      baseFontSize: 3,
      baseLength: 10,
    },
    'df-h2': {
      baseFontSize: 2.5,
      baseLength: 12,
    },
    'df-h3': {
      baseFontSize: 1.5,
      baseLength: 14,
    },
    'df-h4': {
      baseFontSize: 1.25,
      baseLength: 14,
    },
    'df-h5': {
      baseFontSize: 1,
      baseLength: 16,
    },
    'df-h6': {
      baseFontSize: 0.75,
      baseLength: 18,
    },
  }

  const resizeDynamicFont = () => {
    Object.entries(typeMap).forEach(([key, value]) => {
      const baseFontSize = value.baseFontSize
      const baseLength = value.baseLength
      const elements = document.getElementsByClassName(key);
      Array.prototype.forEach.call(elements, (element: HTMLElement) => {
        const textLength = element.textContent?.length ?? 1;
        if (textLength <= baseLength) {
          element.style.fontSize = `${baseFontSize}rem`;
        } else {
          element.style.fontSize = `${baseFontSize * baseLength / textLength}rem`;
        }
      });
    });
  }

  return {
    resizeDynamicFont
  }
}