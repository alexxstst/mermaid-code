use serde::Deserialize;
use std::fmt::Write;

#[derive(Deserialize)]
pub struct Diagram {
    nodes: Vec<Node>,
    edges: Vec<Edge>,
}
#[derive(Deserialize)]
struct Node {
    id: String,
    label: String,
    x: f64,
    y: f64,
    w: f64,
    h: f64,
    shape: String,
    color: usize,
}
#[derive(Deserialize)]
struct Edge {
    from: Endpoint,
    to: Endpoint,
    label: String,
    arrow: String,
}
#[derive(Deserialize)]
#[serde(untagged)]
enum Endpoint {
    Block(String),
    Point { x: f64, y: f64 },
}

fn attr(s: &str) -> String {
    s.replace('&', "&amp;")
        .replace('"', "&quot;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
}

#[tauri::command]
pub fn export_drawio(diagram: Diagram) -> String {
    let mut xml = String::from(
        r#"<mxfile host="Mermaid Code"><diagram name="Diagram"><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>"#,
    );
    for n in diagram.nodes {
        let style = match n.shape.as_str() {
            "diamond" => "rhombus",
            "pill" => "rounded=1;arcSize=100",
            "circle" => "ellipse",
            _ => "rounded=1",
        };
        let fill = match n.color {
            1 => "edf3e6",
            2 => "e7f2fc",
            3 => "f1e8fa",
            4 => "fbf3d9",
            _ => match n.shape.as_str() {
                "pill" => "e6efdf",
                "diamond" => "ffe6d8",
                _ => "fffefb",
            },
        };
        write!(xml,r##"<mxCell id="node-{}" value="{}" style="{};whiteSpace=wrap;html=0;fillColor=#{};strokeColor=#928575;fontSize=16" vertex="1" parent="1"><mxGeometry x="{}" y="{}" width="{}" height="{}" as="geometry"/></mxCell>"##,attr(&n.id),attr(&n.label),style,fill,n.x,n.y,n.w,n.h).unwrap();
    }
    for (i, e) in diagram.edges.iter().enumerate() {
        let style = match e.arrow.as_str() {
            "---" => "endArrow=none",
            "-.->" => "dashed=1",
            "==>" => "strokeWidth=3",
            _ => "endArrow=classic",
        };
        write!(
            xml,
            r#"<mxCell id="edge-{i}" value="{}" style="{style};html=0" edge="1" parent="1""#,
            attr(&e.label)
        )
        .unwrap();
        let mut points = String::new();
        for (side, end) in [("source", &e.from), ("target", &e.to)] {
            match end {
                Endpoint::Block(id) => write!(xml, r#" {side}="node-{}""#, attr(id)).unwrap(),
                Endpoint::Point { x, y } => {
                    write!(points, r#"<mxPoint x="{x}" y="{y}" as="{side}Point"/>"#).unwrap()
                }
            }
        }
        write!(
            xml,
            r#"><mxGeometry relative="1" as="geometry">{points}</mxGeometry></mxCell>"#
        )
        .unwrap();
    }
    xml.push_str("</root></mxGraphModel></diagram></mxfile>");
    xml
}
#[test]
fn arrow_with_free_endpoint() {
    let graph = serde_json::from_str(
        r#"{"nodes":[],"edges":[{"from":{"x":35,"y":44},"to":"A","label":"go","arrow":"-->"}]}"#,
    )
    .unwrap();
    let xml = export_drawio(graph);
    assert!(xml.contains(r#"target="node-A""#));
    assert!(xml.contains(r#"<mxPoint x="35" y="44" as="sourcePoint"/>"#));
}
#[test]
fn editable_nodes_and_edges() {
    let diagram=serde_json::from_str(r#"{"nodes":[{"id":"A","label":"<И> & \"или\"","x":0,"y":0,"w":110,"h":60,"shape":"rect","color":0}],"edges":[{"from":"A","to":"A","label":"ещё","arrow":"-->"}]}"#).unwrap();
    let xml = export_drawio(diagram);
    assert!(xml.contains("&lt;И&gt; &amp; &quot;или&quot;"));
    assert!(xml.contains("source=\"node-A\" target=\"node-A\""));
}
