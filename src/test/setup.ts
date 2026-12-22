import '@testing-library/jest-dom/vitest'

// jsdom cannot draw. It answers null anyway, but prints an error every time it is asked.
if (typeof HTMLCanvasElement !== 'undefined') HTMLCanvasElement.prototype.getContext = () => null
