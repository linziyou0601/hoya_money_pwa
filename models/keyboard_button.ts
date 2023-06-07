export default class KeyboardButton {
  text: string = '';

  constructor(text: string) {
    this.text = text;
  }

  handler: (currentExpression: string) => string = (currentExpression: string) => {
    return (['0', 'NaN'].includes(currentExpression)) ? this.text : `${currentExpression}${this.text}`;
  };

  withHandler: (handler: (currentExpression: string) => string) => KeyboardButton = (handler) => {
    this.handler = handler;
    return this;
  }

  withOperatorHandler: (operator: string) => KeyboardButton = (operator) => {
    this.handler = (text: string) => {
      if (operator === '.') {
        return (text.endsWith('.')) ? text : `${text}${operator}`;
      } else {
        return (['+', '-', '*', '/'].some(ch => text.endsWith(ch))) ? `${text.slice(0, -1)}${operator}`: `${text}${operator}`;
      }
    }
    return this;
  }
}