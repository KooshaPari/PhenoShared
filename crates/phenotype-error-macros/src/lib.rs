//! Procedural macros for Phenotype error types
//!
//! Provides derive macros for automatically implementing error traits.

use proc_macro::TokenStream;
use quote::quote;

/// Derive macro for `PhenotypeError` trait
///
/// Generates `Display` (via `Debug` formatting) and `std::error::Error` impls
/// for the annotated type.
#[proc_macro_derive(PhenotypeError)]
pub fn derive_error(input: TokenStream) -> TokenStream {
    let input = syn::parse_macro_input!(input as syn::DeriveInput);
    let name = &input.ident;
    let (impl_generics, ty_generics, where_clause) = input.generics.split_for_impl();

    let expanded = quote! {
        impl #impl_generics std::fmt::Display for #name #ty_generics #where_clause {
            fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
                write!(f, "{:?}", self)
            }
        }

        impl #impl_generics std::error::Error for #name #ty_generics #where_clause {}
    };

    TokenStream::from(expanded)
}
