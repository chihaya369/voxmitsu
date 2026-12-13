# VoxMitsu Studio 4.0

**One sculpture, three views.**

A butterfly from the front, a heart from the right, a star from above. Turn photos, lettering and sketches into a 3D sculpture that changes as you rotate it.

**[Try it now](https://chihaya369.github.io/voxmitsu/start.html)** · Free in your browser on mobile and desktop. No installation required.

Created by **ちはや (Chihaya)** · [𝕏 @chihaya_369](https://x.com/chihaya_369) · [日本語](README.md)

<p align="center">
  <a href="https://chihaya369.github.io/voxmitsu/start.html"><img src="docs/voxmitsu.gif" width="320" alt="The same sculpture rotates from a blue butterfly to a pink heart and a yellow star"></a>
</p>

## Make your first sculpture

1. Drag the opening sculpture to find all three pictures. Choose **Start creating** for a blank project or **Edit this example** to remix the butterfly.
2. Add a photo, type a word or draw in each view. One picture is enough to start. The first one fills any empty views. Bold shapes and transparent backgrounds work well.
3. Select **Create 3D model**. Rotate it, check each view and adjust the artwork or resolution. Use **Aa** to change fonts, outlines, colors and shadows. Trace letters or add stamps and rainbow strokes in the drawing tab.

Tap the sculpture to hear the cat respond. Press and gently move your finger to pet it. On the title screen and in the editor, tap repeatedly to grow the sculpture. On the fifth tap it bursts into stardust and reforms. The speaker button remembers your sound preference. The app respects reduced motion settings.

## Share your artwork

Choose **Share → GIF**, pick a motion and size, then choose **Make GIF (6 s)**. Preview the loop and save the file to attach to a post. Compact reduces the file size. GIF encoding runs locally without a screen recorder.

The creation kit and GLB exports can include all five motions, one motion or no animation. The kit defaults to all five, GLB to static. In Unity place the generated `_Animated.prefab` and set the Animator integer `Motion` to 1 (Views), 2 (Spin), 3 (Float), 4 (Sway) or 5 (Jump). In Blender select the `_Motion` parent and switch actions in the Action Editor. Standalone FBX and print exports stay static.

These cards show the sculpture at an angle and the three views underneath.

| Kitten · 猫 · CAT | Dream · Sky · Star |
| :---: | :---: |
| ![A kitten, the character for cat and the word CAT](docs/kitten.jpg) | ![A sculpture showing 夢, 空 and 星](docs/letters.jpg) |

Open **Share** to create a three-view card, capture the current angle or record an eight-second rotation. Pick square or portrait. Images are PNG files. Video export uses MP4 or WebM when supported.

For X, select **① Copy image**, then **② Open X** and paste the image into the post. Check that the preview appears before posting. For video or when image copying is unavailable, save the file and attach it manually. The link in the post opens the app. It does not include your project. The system share sheet receives the file alone, and you can copy the caption separately.

## Save and reopen

After you create a model, the app saves applied edits in this browser's IndexedDB. Choose **Open project** to resume. Saving under a name creates a separate copy. Before clearing site data or changing devices, use **My projects → Save to file** to back up a JSON project with the source images. Font availability varies by device, so editing text elsewhere can change its appearance.

Images and model generation stay in your browser. No image processing service or API key is required.

## Use on a phone

For long sessions, open the studio in Safari or Chrome before creating a project. In-app browsers may keep separate storage or restrict file saving. Use the [LINE external link](https://chihaya369.github.io/voxmitsu/start.html?openExternalBrowser=1) or the [link with browser guidance](https://chihaya369.github.io/voxmitsu/start.html?guide=1). The browser guide is also available in the menu and the home screen instructions.

Open the destination browser first. Export your project from **My projects** and import it under **Open project**. If downloads are blocked, use **Copy project data** and **Open from pasted project data** instead. Keep the original tab open until you verify the transfer. The data includes source images and should stay private. The app URL alone does not transfer work. Copying another item replaces the clipboard contents.

- Choose a motion in the editor to play it. Preview motions in the creation kit or GLB dialog. With all five included, the menu below the preview only changes playback. GIF and video previews start with your editor selection.
- Drag with one finger to rotate, pinch to zoom and press 3D to reset the view. The mobile menu offers text sizes up to 200%.
- Choose **Add to Home Screen** for device-specific steps. Use Safari's share menu on iPhone or iPad, or Chrome's menu on Android. A bookmark also works.
- Open the app online first. Wait for the menu to confirm offline readiness before disconnecting. Clearing site data removes the offline copy.
- Use the globe to select Japanese, English, Simplified Chinese, Traditional Chinese or Korean. Unsupported browser languages fall back to English.

## Shape and print

**Shape** offers resolutions from 16 to 128. Rounded and smooth surfaces keep the base fixed. Engraving pauses rounding. Higher resolutions use more memory. The model combines three silhouettes and cannot recover hidden geometry from photos.

| Export | Use |
| --- | --- |
| STL | Single-color mesh in millimeters. |
| Surface-color 3MF | Face colors on a model in millimeters. |
| Multicolor 3MF | Separate material parts with a shared origin. |
| Color-separated STL ZIP | Import all files together as parts of one model. Keep their relative positions. |
| GLB | Vertex colors and materials in one file for glTF viewers and Blender. |
| FBX | Vertex colors in centimeters. A compatible material is needed. |
| Unity / Blender ZIP | FBX, shader, editor scripts and setup instructions. |

For multicolor printing, choose 2–16 filament colors, set the priority view and check each cross-section. A block uses one material, so some views may need a color compromise. Match part IDs such as F01 to your physical filaments in the slicer. Printer profiles and physical slot mappings are not included. If the slicer drops 3MF colors or parts, try the STL ZIP.

The match score measures silhouette overlap before engraving or rounding. Color changes and balance are estimates. Check layer previews, bed contact, wall thickness and support removal in your slicer. Physical prints have not been verified.

## Unity and Blender

Review the supplied scripts before running them.

- **Unity 2022.3 Built-in** — Copy the kit's VoxMitsu_ folder from Assets into your project's Assets. After compilation, place the generated prefab in your scene. Use Tools → VoxMitsu to regenerate missing assets. Existing materials and prefabs are preserved. Import each kit only once. Live Unity, VRChat, URP and Quest compatibility remain unverified.
- **Blender** — Run the Python script beside the FBX from Blender's text editor to connect vertex colors to a material. Each run imports another object. For a script-free option, import the GLB.
- Digital mesh optimization merges coplanar faces with matching colors and normals. Use the print formats for slicing. Material effects vary by viewer. Animated holograms use the Unity shader.

## Run locally

This is a static site with no build step or package installation. From the repository root, run the following command and open [localhost](http://localhost:8080/).

```sh
python -m http.server 8080 --bind 127.0.0.1
```

Use HTTPS for deployment. Update the cache version in `sw.js` when changing app assets. Updates take effect on a subsequent load. The documentation images are separate from the offline app.

| Files | Purpose |
| --- | --- |
| index.html, start.html, title.js, create.js, pet.js | Entry points and interactions |
| inputs.js, letter-studio.js, letter-art.js | Image, text and drawing tools |
| voxels.js, forms.js, studio.js, renderer.js | Shape generation and WebGL 2 or Canvas rendering |
| filaments.js, print-lab.js, mesh.js, kit.js, atelier.js | Multicolor printing, meshes and digital exports |
| project.js, works.js, share.js, share-art.js | Project storage and sharing |
| locale.js, messages*.js, workshop-lang.js, lang-choice.js | Language selection and translations |
| pwa.js, manifest.webmanifest, sw.js | Installation and offline use |

The app targets current Chrome, Edge, Safari and Firefox. Rendering, saving and sharing capabilities vary by browser.

## License

The source code, included example characters and icons are available under the [MIT License](LICENSE). You may modify, redistribute and use them commercially. Keep the copyright and permission notices with copies or substantial portions of the software. Third-party materials you import remain subject to their own terms.
