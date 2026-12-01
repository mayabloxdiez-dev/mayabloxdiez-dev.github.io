function getRandomArrayEntry(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}
fetch('https://api.cdnjs.com/libraries').then(response => response.json()).then(data => {
  window.location.replace(getRandomArrayEntry(data.results).public_url);
});
