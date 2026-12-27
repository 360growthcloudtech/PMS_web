/** A photo made small enough to keep: 1200 px on its longer side. */
export async function readPhoto(file: Blob) {
  const url = URL.createObjectURL(file)
  try {
    const picture = Object.assign(new Image(), { src: url })
    await picture.decode()
    const scale = Math.min(1, 1200 / Math.max(picture.naturalWidth, picture.naturalHeight))
    const canvas = Object.assign(document.createElement("canvas"), { width: Math.round(picture.naturalWidth * scale), height: Math.round(picture.naturalHeight * scale) })
    const pen = canvas.getContext("2d")!
    pen.fillStyle = "#fff"
    pen.fillRect(0, 0, canvas.width, canvas.height)
    pen.drawImage(picture, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL("image/jpeg", 0.8)
  } finally {
    URL.revokeObjectURL(url)
  }
}
