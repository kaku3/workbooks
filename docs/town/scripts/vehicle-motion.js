// Distances are measured between vehicle centers along the curved road.
export function advanceVehicle(x,direction,distance,light,crossings,halfLength=1.05,leaderGap=Infinity,leaderHalfLength=1.05){
  const followingDistance=halfLength+leaderHalfLength+.9;
  let travel=Math.min(distance,Math.max(0,leaderGap-followingDistance));
  if(light!==0)for(const crossing of crossings){
    const stop=crossing-direction*(halfLength+1.45),gap=(stop-x)*direction;
    if(gap>=-.0001)travel=Math.min(travel,Math.max(0,gap));
  }
  return x+direction*travel;
}
