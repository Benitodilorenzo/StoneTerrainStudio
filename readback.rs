use forest_engine::mesh::Mesh;
fn main(){
 let bytes=std::fs::read(std::env::args().nth(1).unwrap()).unwrap();
 let items=Mesh::decode(&bytes).unwrap();
 assert_eq!(items[0].surface,"outcrop");
 assert!(items[0].levels.iter().all(|l|l[1]>0));
 assert_eq!(items[1].surface,"moss");
 for m in &items{
  m.validate().unwrap();
  println!("{} vertices {} LOD {:?}",m.surface,m.vertices.len(),m.levels);
 }
 assert_eq!(Mesh::encode(&items),bytes);
}
