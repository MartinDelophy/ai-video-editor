# Video references in generation plugins

Open **Plugins**, connect a provider and choose **Video reference**. Pick one clip from a local file, **My assets** or a public HTTPS URL when the model supports it. A local clip is previewed in the browser. The whole file, including its audio, is used even if the timeline only plays a trimmed section. Export a shorter clip first if you need a specific range.

Choose the model before setting the output length and frame shape. The inspector shows the accepted input formats and limits. Some models also require a still image. Mention which details to follow in the prompt, such as the camera movement, subject or action. For example, try “Follow the slow camera pan in this clip. Move the scene to a quiet street after rain.”

Selecting a file does not start an upload. **Generate** sends the selected media or links to the connected service. Use media you have permission to share. Services can retain inputs and charge for both reference and output seconds. **Stop waiting** stops the local wait. It does not guarantee a refund or stop an accepted job. Studio Router can decline cancellation once processing starts. Check your provider’s job history before resubmitting an uncertain request.

Completed videos are saved in **My assets**. The reference stays out of the generated asset’s metadata. The plugin panel handles reference submission. The Claude chat tool only advertises its existing modes.

## Switching modes

Atlas Cloud shows the extra model and media controls when you select **Video reference**. The example URL is a placeholder.

| Text to video | Video reference |
| --- | --- |
| ![Text prompt, ratio and duration](screenshots/plugin-text-video.png) | ![Seedance video reference with an HTTPS source, prompt and output controls](screenshots/plugin-reference-video.png) |

## Supported inputs

The table links to the provider contracts used by the editor. Availability depends on account, region and model. A model that only accepts a first frame, reference pictures, an extension or an edit does not qualify for the native video reference selector.

| Plugin | How the editor sends the reference | Official documentation |
| --- | --- | --- |
| ImagineArt | A public URL or a signed upload followed by an asset status check. Sends `input.reference_video_urls`. Models that require a still also get `reference_image_urls`. | [API and upload flow](https://platform.imagine.art/docs) · [Model inputs](https://api.imagine.art/v1/models?limit=100) |
| Atlas Cloud | Sends a URL or uploads the file first. Seedance uses `reference_videos`, Wan 2.7 uses `videos`, Wan 3.0 and H3 use typed `refers`, and Kling O3 uses `video`. Kling motion transfer additionally takes a character image and follows the reference video’s orientation. | [Model endpoints](https://www.atlascloud.ai/docs/openapi-index) · [Upload](https://www.atlascloud.ai/docs/upload-files) · [Motion transfer](https://www.atlascloud.ai/docs/more-models/kwaivgi/kling-v3.0-pro-motion-control/generateVideo) |
| Magic Hour | Sends a named entry in `references` using a file path or direct URL. The editor adds `@clip` when omitted. | [Text to video](https://docs.magichour.ai/api-reference/video-projects/text-to-video) · [Inputs](https://docs.magichour.ai/integration/inputs-and-outputs) |
| MartLLM | Uses model-specific jobs with `reference_video_urls`. Local MP4/MOV files are encoded as data URLs. The editor limits inline files to 20 MB or the lower model limit. | [Video catalog](https://api.martllm.com/v1/models?type=video) · [Example model schema](https://api.martllm.com/v1/models/bytedance/seedance-2-0-reference-to-video) |
| loopling | Offers available models with `constraints.references.videos` above zero. Sends the uploaded file ID or URL in `reference_video_urls`. Manage retained files in your account. | [Video generation](https://loopling.ai/developers/docs/create-video-generation) · [Catalog](https://loopling.ai/v1/models) |
| Studio Router | Requires video support in the model’s reference mode. Sends one uploaded or public URL in `inputs.reference_videos` and reuses the job key on uncertain retries. | [API](https://studiorouter.com/docs) · [Catalog](https://api.studiorouter.com/v1/models) |
| HaryAI | Uses models returned for the connected key. Seedance uses ModelArk `video_url` with role `reference_video`. HappyWan and Wan 3.0 use DashScope `input.media` and the matching task endpoint. | [Video API](https://haryai.com/en/docs/video) |
| Wan (Alibaba) | Supply a public HTTPS MP4/MOV URL. Wan 3.0, Wan 2.7 and HappyWan receive a typed `input.media` item. Wan 2.6 uses `reference_urls` and the subject token `character1`. | [Wan 3.0](https://www.alibabacloud.com/help/en/model-studio/wan3-video-generation-api-reference/) · [2.7](https://www.alibabacloud.com/help/en/model-studio/wan-video-to-video-api-reference) · [2.6](https://www.alibabacloud.com/help/en/model-studio/legacy-wan-reference-to-video-api-reference) · [HappyWan](https://www.alibabacloud.com/help/en/model-studio/happywan-video-generation-api-reference) |
| Puter.js | Choose **Edit video**. Gemini Omni Flash and FLUX 3 use `inputVideo` to edit the source. The Omni models take the original duration. | [Puter video SDK](https://docs.puter.com/AI/txt2vid/) |
| ComfyUI | Choose a local clip in an API-format workflow that has the video placeholder below. The workflow determines how the reference is used. | [Video nodes](https://github.com/Comfy-Org/ComfyUI/blob/master/comfy_extras/nodes_video.py) · [Server routes](https://docs.comfy.org/development/comfyui-server/comms_routes) |
| Stable Diffusion WebUI / Forge | The standard text and image endpoints do not define video reference input. Extension-specific endpoints are outside this connector. | [Standard API](https://github.com/AUTOMATIC1111/stable-diffusion-webui/wiki/API) |

## ComfyUI workflow setup

In a working video workflow exported in API format, replace the filename on a `LoadVideo` node with the literal `{{video}}`. This fragment shows only the affected node.

```json
{
  "15": {
    "class_type": "LoadVideo",
    "inputs": { "file": "{{video}}" }
  }
}
```

For Video Helper Suite, use `VHS_LoadVideo` with `inputs.video`. The editor uploads the file once to the connected loopback server and passes its returned filename to matching nodes. A placeholder in plain prompt text never triggers a file upload.

## Hosting Wan

Wan needs the same-origin relay. Vite development, Vite preview and `npm run chat:serve` use `scripts/wan-proxy.mjs`. Netlify bundles `netlify/edge-functions/wan.js` when deploying the repository with a build. Both share `scripts/wan-target.mjs`. Deploying only the static `dist` directory to a host without the relay leaves Wan unavailable.

The editor keeps the key in session memory. The relay passes it only to the selected Alibaba API endpoint. Result downloads use the signed storage URL in an HTTP header, omit credentials and validate every redirect. A public URL’s reachability, encoding and duration are checked by the provider. The editor does not fetch arbitrary remote video URLs for a preview.
