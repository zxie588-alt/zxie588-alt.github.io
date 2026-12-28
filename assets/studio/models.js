// Each file contains only the display geometry of a single CAD configuration.
export const models = {
  flex: {
    assembly:true, explode:true, file:"steel-flex",
    title:'Knee & ankle exoskeleton', project:'wearable-knee-exoskeleton', eye:[.38,.26,.91],
    note:'120° flexion. Two inner knee cables are hidden in this pose.',
    details:[[.031,.036,.084],[.166,.054,.10]],
    variants:{flex:'Flexed 120°',straight:'Extended 0°'}
  },
  straight: {
    assembly:true, explode:true, file:"steel-straight",
    title:'Knee & ankle exoskeleton', project:'wearable-knee-exoskeleton', eye:[-.28,.42,.9],
    note:'Extended leg. Follow the cable housings from the drives to the shoe.',
    details:[[.006,0,.081],[-.154,0,.10]],
    variants:{flex:'Flexed 120°',straight:'Extended 0°'}
  },
  octo: {
    title:'Octocopter',project:'terrain-mapping',polished:true,eye:[-.72,.56,1],explode:true,
    note:'Reconstructed from prototype photos and design notes. Explode the model to see the five deck mounts.',
    variants:{octo:'Airframe',payload:'Gimbal'}
  },
  payload: {
    title:'Three-axis sensor gimbal',project:'terrain-mapping',polished:true,eye:[.56,.17,1],explode:true,
    note:'Five isolators suspend the gimbal. The LiDAR, camera and radar share one rigid carrier. Approximate geometry.',
    variants:{octo:'Airframe',payload:'Gimbal'}
  },
  jellyfish: {
    title:'Robotic jellyfish',project:'jellyfish-mechanism',eye:[.59,.45,1],
    shell:true,explode:true,note:'Four servos drive eight flexible blades. Hide the shell to trace the linkages.'
  },
  rig: {
    title:'Kirigami knee test rig',project:'kirigami-knee-test-rig',eye:[-.43,.48,1],
    note:'R04 assembly at 30°. The pivot sets the knee angle independently of the sliding carriage.'
  },
  ventilation: {
    title:'Home ventilation',project:'nz-home-ventilation',eye:[-.5,1.1,1],
    note:'Early duct layout. Blue ducts supply fresh air. Teal ducts carry extract air.',
    variants:{ventilation:'Duct layout',kit:'Test duct'}
  },
  kit: {
    title:'Ventilation test duct',project:'nz-home-ventilation',eye:[.9,.86,-1.25],
    note:'Validation kit concept with a 150 mm duct, sensor pod, fan and electronics tray.',
    variants:{ventilation:'Duct layout',kit:'Test duct'}
  },
  hub: {
    title:'Wheel hub encoder',project:'wheel-hub-encoder',eye:[.88,.34,.48],explode:true,
    note:'The five claws turn with the wheel. The fixed mount holds the sensor still.'
  },
  sensor: {
    title:'Gas sensor enclosure',project:'gas-sensor',eye:[.72,.535,-1],explode:true,
    note:'The handle, lid and base of the portable enclosure. Electronics are omitted.'
  }
};
for (const [id,model] of Object.entries(models)) model.id=id;
