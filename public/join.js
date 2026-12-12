const joinUrl = `${location.origin}/play.html`;
document.querySelector('#joinUrl').textContent = joinUrl;
new QRCode(document.querySelector('#qrcode'), { text: joinUrl, width: 230, height: 230, colorDark: '#18212f', colorLight: '#ffffff' });
