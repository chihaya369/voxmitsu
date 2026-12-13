// Self-contained templates are strings. The browser never runs Unity or Blender scripts.
const kitCode={
  "editor": "// VoxMitsu Studio. Editor-only, scoped to this export. Existing materials and prefabs are kept.\nusing UnityEngine;\nusing UnityEditor;\nusing System.IO;\n\ninternal sealed class VM_TOKEN : AssetPostprocessor\n{\n    const string Key = \"VoxMitsu_TOKEN\";\n    const string Menu = \"Tools/VoxMitsu/Create TOKEN\";\n    static bool queued;\n\n    [InitializeOnLoadMethod]\n    static void Load() { Queue(); }\n\n    static void OnPostprocessAllAssets(string[] imported, string[] deleted, string[] moved, string[] from)\n    {\n        foreach (string path in imported)\n            if (path.EndsWith(\"/\" + Key + \".fbx\") || path.EndsWith(\"/\" + Key + \".shader\"))\n            { Queue(); break; }\n    }\n\n    static void Queue()\n    {\n        if (queued) return;\n        queued = true;\n        EditorApplication.delayCall += Run;\n    }\n\n    [MenuItem(Menu)]\n    static void Run()\n    {\n        queued = false;\n        foreach (string guid in AssetDatabase.FindAssets(Key + \" t:Model\", new[] { \"Assets\" }))\n        {\n            string path = AssetDatabase.GUIDToAssetPath(guid);\n            if (Path.GetFileName(path) != Key + \".fbx\") continue;\n            string prefix = path.Substring(0, path.Length - 4);\n            Shader shader = AssetDatabase.LoadAssetAtPath<Shader>(prefix + \".shader\");\n            GameObject source = AssetDatabase.LoadAssetAtPath<GameObject>(path);\n            if (!shader || !source || !File.Exists(Path.GetDirectoryName(path) + \"/Editor/VM_TOKEN.cs\")) continue;\n            if (ShaderUtil.ShaderHasError(shader)) { Debug.LogError(\"VoxMitsu: check the Built-in shader import.\"); continue; }\n            var root = source.GetComponentInChildren<MeshFilter>(true);\n            if (!root || !root.sharedMesh || !root.sharedMesh.HasVertexAttribute(UnityEngine.Rendering.VertexAttribute.Color))\n            { Debug.LogWarning(\"VoxMitsu: mesh has no vertex colors. Check model import settings.\"); continue; }\n            string matPath = prefix + \".mat\";\n            Material mat = AssetDatabase.LoadAssetAtPath<Material>(matPath);\n            if (!mat && !File.Exists(matPath))\n            {\n                mat = new Material(shader);\n                mat.name = Key;\n                mat.enableInstancing = true;\n                AssetDatabase.CreateAsset(mat, matPath);\n            }\n            if (!mat) continue;\n            if (File.Exists(prefix + \".prefab\"))\n            {\n                // EXISTING_MOTION\n                continue;\n            }\n            var instance = (GameObject)PrefabUtility.InstantiatePrefab(source);\n            try\n            {\n                instance.name = Key;\n                foreach (var r in instance.GetComponentsInChildren<MeshRenderer>(true))\n                    r.sharedMaterial = mat;\n                // A variant keeps the link to the FBX and requires no runtime component.\n                var prefab = PrefabUtility.SaveAsPrefabAsset(instance, prefix + \".prefab\");\n                // NEW_MOTION\n                if (prefab) Debug.Log(\"VoxMitsu prefab ready: \" + prefix + \".prefab\", prefab);\n            }\n            finally { Object.DestroyImmediate(instance); }\n        }\n    }\n    // MOTION_BUILDER\n}",
  "shader": "// Built-in RP, single pass stereo and GPU instancing.\nShader \"VoxMitsu/TOKEN/PRESET\" {\n Properties {\n   _Tint (\"Tint\", Color) = (1,1,1,1)\n   _Light (\"Scene light\", Range(0,1)) = 0.48\n   _Intensity (\"Brightness\", Range(0,4)) = 1\n   [Toggle] _SRGB (\"Convert sRGB vertex data in Linear projects\", Float) = 1\n }\n SubShader {\n   Tags { \"RenderType\"=\"RENDERTYPE\" \"Queue\"=\"QUEUE\" }\n   Pass {\n     Tags { \"LightMode\"=\"ForwardBase\" }\n     CULLMODE\n     BLENDMODE\n     CGPROGRAM\n     #pragma target 3.0\n     #pragma vertex vert\n     #pragma fragment frag\n     #pragma multi_compile_instancing\n     #include \"UnityCG.cginc\"\n     #include \"Lighting.cginc\"\n     #define VM_STYLE STYLENUM\n     struct appdata {\n       float4 pos:POSITION;\n       float3 normal:NORMAL;\n       float4 color:COLOR;\n       UNITY_VERTEX_INPUT_INSTANCE_ID\n     };\n     struct VertexOut {\n       float4 pos:SV_POSITION;\n       float3 posWS:TEXCOORD0;\n       float3 normalWS:TEXCOORD1;\n       half3 color:TEXCOORD2;\n       UNITY_VERTEX_OUTPUT_STEREO\n     };\n     half4 _Tint;\n     half _Light, _Intensity, _SRGB;\n     VertexOut vert(appdata v) {\n       VertexOut o;\n       UNITY_SETUP_INSTANCE_ID(v);\n       UNITY_INITIALIZE_OUTPUT(VertexOut,o);\n       UNITY_INITIALIZE_VERTEX_OUTPUT_STEREO(o);\n       o.pos=UnityObjectToClipPos(v.pos);\n       o.posWS=mul(unity_ObjectToWorld,v.pos).xyz;\n       o.normalWS=UnityObjectToWorldNormal(v.normal);\n       o.color=v.color.rgb;\n       #ifndef UNITY_COLORSPACE_GAMMA\n       if (_SRGB>.5) o.color=GammaToLinearSpace(o.color);\n       #endif\n       return o;\n     }\n     half4 frag(VertexOut i):SV_Target {\n       UNITY_SETUP_STEREO_EYE_INDEX_POST_VERTEX(i);\n       float3 N=normalize(i.normalWS);\n       float3 V=normalize(UnityWorldSpaceViewDir(i.posWS));\n       float3 L=normalize(UnityWorldSpaceLightDir(i.posWS)+float3(.0001,.0001,.0001));\n       half rim=pow(1-saturate(abs(dot(N,V))),2.5);\n       half3 albedo=i.color*_Tint.rgb;\n       half3 direct=max(0,ShadeSH9(float4(N,1)))+_LightColor0.rgb*saturate(dot(N,L));\n       half3 col=albedo*lerp(half3(1,1,1),direct,_Light);\n       half sheen=pow(saturate(dot(reflect(-V,N),L)),32);\n       half alpha=1;\n       #if VM_STYLE==1\n          col+=.42*sheen+.1*rim;\n       #elif VM_STYLE==2\n          half3 R=reflect(-V,N);\n          half3 env=DecodeHDR(UNITY_SAMPLE_TEXCUBE(unity_SpecCube0,R),unity_SpecCube0_HDR);\n          col=col*.46+albedo*(env+.9*sheen+.32*rim);\n       #elif VM_STYLE==3\n          col=lerp(col,half3(1,1,1),.07)+.22*sheen+.12*rim;\n       #elif VM_STYLE==4\n          col=albedo*2.6+rim*.15;\n       #elif VM_STYLE==5\n          col=col+.35*rim+.3*sheen;\n          alpha=.52+.32*rim;\n       #elif VM_STYLE==6\n          half3 bands=.5+.5*cos(6.283185*(rim+i.posWS.y*4+_Time.y*.18+float3(0,.33,.67)));\n          col+=bands*(.22+.48*rim);\n       #endif\n       return half4(col*_Intensity,alpha);\n     }\n     ENDCG\n   }\n }\n FallBack Off\n}",
  "blender": "# Blender 4.x/5.x. Open in the Text Editor, Run Script.\nfrom pathlib import Path\nimport bpy\n\nkey = 'VoxMitsu_TOKEN'\nstyle = STYLENUM\npaths = []\nif '__file__' in globals():\n    paths.append(Path(__file__).resolve().parent)\nfor text in bpy.data.texts:\n    if text.filepath and Path(text.filepath).name == key + '.py':\n        paths.append(Path(bpy.path.abspath(text.filepath)).resolve().parent)\nfbx_path = next((d / (key+'.fbx') for d in paths if (d / (key+'.fbx')).is_file()), None)\nif not fbx_path:\n    raise RuntimeError('Open the Python file next to its matching VoxMitsu FBX.')\nbefore = {o.as_pointer() for o in bpy.data.objects}\nbpy.ops.import_scene.fbx(filepath=str(fbx_path), colors_type='SRGB', use_image_search=False, use_anim=False)\nobjects = [o for o in bpy.data.objects if o.as_pointer() not in before and o.type == 'MESH']\nif not objects:\n    raise RuntimeError('No mesh imported')\nmat = bpy.data.materials.new(key + '_PRESET')\nmat.use_nodes = True\nnodes, links = mat.node_tree.nodes, mat.node_tree.links\nsurface = next(node for node in nodes if node.type == 'BSDF_PRINCIPLED')\nattr = nodes.new('ShaderNodeVertexColor')\nattr.location = (-420,240)\nattr.layer_name = objects[0].data.color_attributes[0].name\nlinks.new(attr.outputs['Color'], surface.inputs['Base Color'])\nsurface.inputs['Roughness'].default_value = ROUGH\nsurface.inputs['Metallic'].default_value = METAL\nif style == 3:\n    surface.inputs['Coat Weight'].default_value = .65\nif style == 4:\n    links.new(attr.outputs['Color'], surface.inputs['Emission Color'])\n    surface.inputs['Emission Strength'].default_value = 1.6\nif style == 5:\n    surface.inputs['Alpha'].default_value = .56\n    if hasattr(mat, 'surface_render_method'):\n        mat.surface_render_method = 'DITHERED'\n    elif hasattr(mat, 'blend_method'):\n        mat.blend_method = 'BLEND'\nif style == 6 and 'Iridescence Weight' in surface.inputs:\n    surface.inputs['Iridescence Weight'].default_value = 1.0\nelif style == 6:\n    fresnel = nodes.new('ShaderNodeLayerWeight')\n    ramp = nodes.new('ShaderNodeValToRGB')\n    mix = nodes.new('ShaderNodeMixRGB')\n    fresnel.location, ramp.location, mix.location = (-860,-120), (-650,-100), (-220,160)\n    ramp.color_ramp.elements[0].color = (.05,.8,1.,1.)\n    ramp.color_ramp.elements.new(.45).color = (.82,.09,1.,1.)\n    ramp.color_ramp.elements[1].color = (.82,.09,1.,1.)\n    ramp.color_ramp.elements[-1].color = (1.,.45,.08,1.)\n    links.new(fresnel.outputs['Facing'],ramp.inputs['Fac'])\n    mix.blend_type = 'ADD'\n    mix.inputs[0].default_value = .23\n    links.new(attr.outputs['Color'],mix.inputs[1])\n    links.new(ramp.outputs['Color'],mix.inputs[2])\n    links.new(mix.outputs[0],surface.inputs['Base Color'])\nfor obj in objects:\n    obj.name = key\n    obj.data.materials.clear()\n    obj.data.materials.append(mat)\nprint('VoxMitsu ready:', key, len(objects), attr.layer_name)\n"
};
const unityAnimation=`
    static void Animated(string prefix, GameObject prefab)
    {
        string animated = prefix + "_Animated.prefab";
        if (!prefab || File.Exists(animated)) return;
        var holder = new GameObject(Key + "_Animated");
        try
        {
            var pivot = new GameObject("Pivot").transform;
            pivot.SetParent(holder.transform, false);
            var art = (GameObject)PrefabUtility.InstantiatePrefab(prefab);
            art.transform.SetParent(pivot, false);
            var renderers = art.GetComponentsInChildren<MeshRenderer>(true);
            if (renderers.Length == 0) return;
            Bounds bounds = renderers[0].bounds;
            foreach (var r in renderers) bounds.Encapsulate(r.bounds);
            float span = Mathf.Max(bounds.size.x, bounds.size.y, bounds.size.z);
            Vector3 center = bounds.center;
            pivot.localPosition = center;
            art.transform.localPosition -= center;
            string path = prefix + ".controller";
            var controller = AssetDatabase.LoadAssetAtPath<UnityEditor.Animations.AnimatorController>(path);
            if (!File.Exists(path))
            {
                controller = UnityEditor.Animations.AnimatorController.CreateAnimatorControllerAtPath(path);
                controller.AddParameter(new UnityEngine.AnimatorControllerParameter {
                    name = "Motion", type = AnimatorControllerParameterType.Int, defaultInt = FIRST_ID
                });
                var machine = controller.layers[0].stateMachine;
                UNITY_CLIPS
                EditorUtility.SetDirty(controller);
                AssetDatabase.SaveAssets();
            }
            if (!controller) return;
            var animator = holder.AddComponent<Animator>();
            animator.runtimeAnimatorController = controller;
            animator.applyRootMotion = false;
            PrefabUtility.SaveAsPrefabAsset(holder, animated);
        }
        finally { Object.DestroyImmediate(holder); }
    }

    static void AddClip(UnityEditor.Animations.AnimatorStateMachine machine, string prefix,
        Vector3 center, float span, int id, string name, float[] samples)
    {
        string path = prefix + "_" + name + ".anim";
        var clip = AssetDatabase.LoadAssetAtPath<AnimationClip>(path);
        if (!File.Exists(path))
        {
            clip = new AnimationClip { name = name, frameRate = 20f };
            string[] props = { "localRotation.x", "localRotation.y", "localRotation.z", "localRotation.w",
                               "localPosition.y", "localScale.x", "localScale.y", "localScale.z" };
            for (int channel = 0; channel < props.Length; channel++)
            {
                var keys = new Keyframe[samples.Length / 7];
                for (int j = 0; j < keys.Length; j++)
                {
                    int k = j * 7;
                    float v = samples[k + Mathf.Min(6, channel + 1)];
                    // Handedness conversion for the imported FBX.
                    if (channel == 1 || channel == 2) v = -v;
                    if (channel == 4) v = center.y + span * v;
                    keys[j] = new Keyframe(samples[k], v);
                }
                var curve = new AnimationCurve(keys);
                for (int k = 0; k < keys.Length; k++)
                {
                    AnimationUtility.SetKeyLeftTangentMode(curve, k, AnimationUtility.TangentMode.Linear);
                    AnimationUtility.SetKeyRightTangentMode(curve, k, AnimationUtility.TangentMode.Linear);
                }
                clip.SetCurve("Pivot", typeof(Transform), props[channel], curve);
            }
            clip.EnsureQuaternionContinuity();
            var settings = AnimationUtility.GetAnimationClipSettings(clip);
            settings.loopTime = true;
            AnimationUtility.SetAnimationClipSettings(clip, settings);
            AssetDatabase.CreateAsset(clip, path);
        }
        var state = machine.AddState(name, new Vector3(330, 65 * id, 0));
        state.motion = clip;
        if (machine.states.Length == 1) machine.defaultState = state;
        var transition = machine.AddAnyStateTransition(state);
        transition.hasExitTime = false;
        transition.hasFixedDuration = true;
        transition.duration = .16f;
        transition.canTransitionToSelf = false;
        transition.AddCondition(UnityEditor.Animations.AnimatorConditionMode.Equals, id, "Motion");
    }
`;
const blenderAnimation=`
# Put animation on a parent, preserving the source mesh orientation and scale.
from mathutils import Vector
bpy.context.view_layer.update()
corners = [obj.matrix_world @ Vector(p) for obj in objects for p in obj.bound_box]
lo = Vector(min(v[i] for v in corners) for i in range(3))
hi = Vector(max(v[i] for v in corners) for i in range(3))
center = (lo + hi) * .5
span = max(hi - lo)
pivot = bpy.data.objects.new(key + "_Motion", None)
bpy.context.collection.objects.link(pivot)
pivot.location = center
pivot.rotation_mode = 'QUATERNION'
pivot.empty_display_size = span * .1
bpy.context.view_layer.update()
for obj in objects:
    world = obj.matrix_world.copy()
    obj.parent = pivot
    obj.matrix_world = world
scene = bpy.context.scene
fps = scene.render.fps / scene.render.fps_base
anim = pivot.animation_data_create()
first = None
for name, samples in BLENDER_CLIPS:
    action = bpy.data.actions.new(key + "_" + name)
    action.use_fake_user = True
    anim.action = action
    for t, x, y, z, w, rise, scale in samples:
        pivot.rotation_quaternion = (w, x, -z, y)
        pivot.location = center + Vector((0, 0, rise * span))
        pivot.scale = (scale,) * 3
        for channel in ('location', 'rotation_quaternion', 'scale'):
            pivot.keyframe_insert(data_path=channel, frame=1 + t * fps)
    if first is None:
        first = action
anim.action = first
if hasattr(anim, 'action_slot') and len(first.slots):
    anim.action_slot = first.slots[0]
bpy.context.view_layer.objects.active = pivot
pivot.select_set(True)
scene.frame_set(scene.frame_current)
`;

function createKit(job,m,bytes) {
  const {token,kind}=job;
  if(!/^[A-F0-9]{12}$/.test(token))throw Error('Invalid asset id');
  const key='VoxMitsu_'+token;
  const [name,label,metal,rough]=Atelier.styles[kind],glass=kind===5;
  const config={TOKEN:token,PRESET:name,STYLENUM:kind,METAL:metal,ROUGH:rough,RENDERTYPE:glass?'Transparent':'Opaque',
    QUEUE:glass?'Transparent':'Geometry',CULLMODE:glass?'Cull Off':'Cull Back',
    BLENDMODE:glass?'Blend SrcAlpha OneMinusSrcAlpha\n     ZWrite Off':'ZWrite On'};
  const fill=template=>template.replace(/TOKEN|PRESET|STYLENUM|METAL|ROUGH|RENDERTYPE|QUEUE|CULLMODE|BLENDMODE/g,k=>config[k]);
  const base='Assets/'+key+'/'+key;
  const report={name:key,preset:name,unit:'cm',sizeMm:job.size,triangles:m.indices.length/2,originalTriangles:job.packed.length,vertexColor:'Color',materialCount:1};
  const tips = {
    en:[
      'Longest side {mm} mm · {tri} triangles',
      'Copy the extracted Assets/{key} folder into your project’s Assets folder.',
      'After compilation, the Editor script creates a .mat and a .prefab beside the FBX. Place the prefab in your scene. Keep the original FBX and shader.',
      'To run again, choose Tools > VoxMitsu > Create {token}. Existing materials and prefabs are preserved. Avoid duplicate copies of the Editor script.',
      'If colors appear too dark, toggle sRGB conversion on the material. Enable Bloom for a neon glow.',
      'Designed for VRChat PC worlds. Compatibility with URP and mobile has not been verified.',
      'Open {key}.py in the Scripting text editor and choose Run Script. It imports the adjacent FBX and sets up the material.',
      'Check Material Preview. Each run adds a new object. You can also export GLB from the studio and import it as glTF 2.0 without scripts.',
      'Optimized meshes are for real-time viewing. For 3D printing, export STL or 3MF from the studio.'
    ],
    'zh-Hans':[
      '最长边 {mm} mm · {tri} 个三角形',
      '将解压后的 Assets/{key} 文件夹复制到项目的 Assets 文件夹中。',
      '编译后，Editor 脚本会在 FBX 旁生成 .mat 和 .prefab。将预制体放入场景，并保留原始 FBX 和着色器。',
      '通过 Tools > VoxMitsu > Create {token} 重新运行。不会覆盖已有的材质和预制体。请勿重复导入同一个 Editor 脚本。',
      '如果颜色过暗，请切换材质的 sRGB 转换设置。霓虹光晕需要启用 Bloom。',
      '适用于 VRChat 的 PC 世界。尚未验证 URP 或移动设备的兼容性。',
      '在 Scripting 的文本编辑器中打开 {key}.py 并运行脚本。它会导入同目录的 FBX 并设置材质。',
      '在材质预览中检查效果。每次运行都会添加一个新物体。也可直接从应用导出 GLB，以 glTF 2.0 格式导入，无需脚本。',
      '简化模型适用于实时显示。3D 打印请使用应用导出的 STL 或 3MF。'
    ],
    'zh-Hant':[
      '最長邊 {mm} mm · {tri} 個三角形',
      '將解壓縮後的 Assets/{key} 資料夾複製到專案的 Assets 資料夾內。',
      '編譯後，Editor 腳本會在 FBX 旁產生 .mat 和 .prefab。將 Prefab 放入場景，並保留原始 FBX 和著色器。',
      '透過 Tools > VoxMitsu > Create {token} 重新執行。不會覆寫現有的材質和 Prefab。請勿重複匯入相同的 Editor 腳本。',
      '若顏色過暗，請切換材質的 sRGB 轉換設定。霓虹光暈需要啟用 Bloom。',
      '適用於 VRChat 的 PC 世界。尚未確認 URP 或行動裝置的相容性。',
      '在 Scripting 的文字編輯器中開啟 {key}.py 並執行腳本。它會匯入同一資料夾的 FBX 並設定材質。',
      '請在材質預覽中確認效果。每次執行都會新增物件。也可直接從應用程式匯出 GLB，並以 glTF 2.0 格式匯入，無需腳本。',
      '簡化模型適用於即時顯示。3D 列印請使用應用程式匯出的 STL 或 3MF。'
    ],
    ko:[
      '가장 긴 변 {mm} mm · 삼각형 {tri}개',
      '압축을 푼 Assets/{key} 폴더를 프로젝트의 Assets 폴더 안에 복사하세요.',
      '컴파일이 끝나면 Editor 스크립트가 FBX 옆에 .mat과 .prefab을 만듭니다. 프리팹을 씬에 배치하고 원본 FBX와 셰이더는 그대로 두세요.',
      '다시 실행하려면 Tools > VoxMitsu > Create {token}을 선택하세요. 기존 머티리얼과 프리팹은 유지됩니다. 같은 Editor 스크립트를 중복으로 넣지 마세요.',
      '색이 너무 어두우면 머티리얼의 sRGB 변환 설정을 바꾸세요. 네온 빛 번짐에는 Bloom이 필요합니다.',
      'VRChat PC 월드용입니다. URP 및 모바일 호환성은 확인하지 않았습니다.',
      'Scripting의 텍스트 편집기에서 {key}.py를 열고 스크립트를 실행하세요. 같은 폴더의 FBX를 불러와 머티리얼을 설정합니다.',
      '머티리얼 미리보기에서 확인하세요. 실행할 때마다 새 오브젝트가 추가됩니다. 스크립트 없이 앱에서 GLB를 내보내 glTF 2.0으로 가져올 수도 있습니다.',
      '최적화 모델은 실시간 표시용입니다. 3D 프린팅에는 앱에서 내보낸 STL이나 3MF를 사용하세요.'
    ]
  }[job.lang];
  const values = {key,token,mm:job.size,tri:report.triangles};
  const readme=tips ? [
    'VoxMitsu Studio 4  /  '+key+'  /  '+(job.surfaceLabel || name),tips[0],'',
    'Unity 2022.3 / Built-in Render Pipeline',...tips.slice(1,6),'',
    'Blender 4.x / 5.x',...tips.slice(6,8),'',tips[8],
    'MIT License • https://github.com/chihaya369/voxmitsu'
  ].join('\r\n').replace(/\{(key|token|mm|tri)\}/g,(_,k)=>values[k]) : [
    'VoxMitsu Studio 4  /  '+key+'  /  '+label,
    '最大辺 '+job.size+' mm　'+report.triangles+' 三角形',
    '',
    'Unity 2022.3 / Built-in Render Pipeline',
    '展開した Assets 内の '+key+' フォルダーをプロジェクトの Assets 直下にコピーしてください。',
    '同梱の Editor スクリプトがコンパイル後に同じフォルダーへ .mat と .prefab を作成します。',
    'シーンには FBX ではなく生成した Prefab を配置します。元の FBX・シェーダーも残してください。',
    '再実行は Tools > VoxMitsu > Create '+token+' から。既存の .mat や .prefab は上書きしません。',
    '同一の出力を2回取り込む場合、同じ Editor スクリプトを重複させないでください。',
    '色が暗すぎる場合はマテリアルの sRGB 変換を切り替えます。ネオンの光のにじみには Bloom 設定が必要です。',
    'VRChat の PC ワールドを想定しています。URP・モバイル向けの互換性は確認していません。',
    '',
    'Blender 4.x / 5.x',
    'Scripting のテキストエディターで '+key+'.py を開き「スクリプト実行」。隣の FBX を読み込んでマテリアルを設定します。',
    'マテリアルプレビューで確認してください。再実行すると新しいオブジェクトが追加されます。',
    'スクリプトを使わない場合はアプリで GLB を書き出し、glTF 2.0 として読み込めます。',
    '',
    '軽量化モデルはリアルタイム表示用です。3Dプリントにはアプリの STL または 3MF を使ってください。',
    'MIT License • https://github.com/chihaya369/voxmitsu'
  ].join('\r\n');
  const clips=VoxMotion.clips(job.motion);
  let editor=fill(kitCode.editor),blender=fill(kitCode.blender),guide=readme;
  if(clips.length){
    const calls=clips.map(({name,id,keys})=>{
      const rows=keys.map(row=>row.map(x=>x+'f').join(', ')).join(',\n                    ');
      return 'AddClip(machine, prefix, center, span, '+(id+1)+', "'+name+'", new float[] {\n                    '+rows+' });';
    });
    const add=unityAnimation.replace('FIRST_ID',clips[0].id+1).replace('UNITY_CLIPS',calls.join('\n                '));
    editor=editor.replace('// EXISTING_MOTION','Animated(prefix, AssetDatabase.LoadAssetAtPath<GameObject>(prefix + ".prefab"));')
      .replace('// NEW_MOTION','Animated(prefix, prefab);')
      .replace('    // MOTION_BUILDER',add);
    blender+=blenderAnimation.replace('BLENDER_CLIPS',JSON.stringify(clips.map(c=>[c.name,c.keys])));
    report.animations=clips.map(({name,id,keys})=>({name,Motion:id+1,seconds:keys[keys.length-1][0]}));
    const help={
      ja:'Unityでは _Animated.prefab を配置し、Animator の整数 Motion で動きを切り替えます。Blenderでは _Motion を選び、アクションエディターで切り替えます。',
      en:'Place _Animated.prefab in Unity. Set the Animator integer Motion to switch loops. In Blender select _Motion and switch actions in the Action Editor.',
      'zh-Hans':'在 Unity 放置 _Animated.prefab，用 Animator 的整数 Motion 切换动作。在 Blender 选择 _Motion，在动作编辑器中切换。',
      'zh-Hant':'在 Unity 放置 _Animated.prefab，用 Animator 的整數 Motion 切換動作。在 Blender 選取 _Motion，在動作編輯器中切換。',
      ko:'Unity에 _Animated.prefab을 배치하고 Animator의 정수 Motion으로 전환하세요. Blender에서는 _Motion을 선택하고 액션 에디터에서 전환하세요.'
    };
    guide+='\r\n\r\n'+(help[job.lang]||help.ja)+'\r\n'+report.animations.map(a=>
      'Motion = '+a.Motion+'   '+a.name+'   '+a.seconds+'s').join('\r\n');
  }
  return zip([
    [base+'.fbx',bytes],[base+'.shader',fill(kitCode.shader)],
    ['Assets/'+key+'/Editor/VM_'+token+'.cs',editor],
    [base+'.py',blender],['README.txt',guide],
    ['model.json',JSON.stringify(report,null,2)],['LICENSE',kitLicense]
  ]).slice(0,undefined,'application/zip');
}

const kitLicense="MIT License\n\nCopyright (c) 2026 chihaya369\n\nPermission is hereby granted, free of charge, to any person obtaining\na copy of this software and associated documentation files (the\n\"Software\"), to deal in the Software without restriction, including\nwithout limitation the rights to use, copy, modify, merge, publish,\ndistribute, sublicense, and/or sell copies of the Software, and to\npermit persons to whom the Software is furnished to do so, subject to\nthe following conditions:\n\nThe above copyright notice and this permission notice shall be\nincluded in all copies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND,\nEXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF\nMERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.\nIN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY\nCLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT,\nTORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE\nSOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.";
