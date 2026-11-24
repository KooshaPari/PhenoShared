# Build environment for the Slint POC on Linux.
#
# Slint's font stack (fontique -> yeslogic-fontconfig-sys) needs fontconfig's pkg-config file at
# BUILD time. On a bare nix shell that file is not on PKG_CONFIG_PATH, which is the one wall we hit
# building this crate; setting it here keeps the requirement in the repo instead of in someone's
# shell history.
#
#   nix-shell --run 'cargo test'
{ pkgs ? import <nixpkgs> { } }:
pkgs.mkShell {
  buildInputs = [
    pkgs.rustc
    pkgs.cargo
    pkgs.gcc
    pkgs.pkg-config
    pkgs.fontconfig
    pkgs.freetype
  ];

  PKG_CONFIG_PATH = "${pkgs.fontconfig.dev}/lib/pkgconfig:${pkgs.freetype.dev}/lib/pkgconfig";
}
